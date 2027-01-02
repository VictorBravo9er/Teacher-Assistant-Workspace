import { getAuthClient } from "./supabaseClient.ts";
import { supabaseSecretKey } from "./env.ts";

export interface CallerAuthContext {
  isServiceRole: boolean;
  userId?: string;
  isTeacher?: boolean;
  isAuthorized: boolean;
  statusCode?: 401 | 403 | 500;
  errorMessage?: string;
}

/**
 * Universal authorization helper for Edge Functions.
 * Handles both:
 * 1. FastAPI backend server calls (Bearer SUPABASE_SERVICE_ROLE_KEY)
 * 2. Authenticated frontend user calls (Bearer JWT)
 *
 * If classId is provided, checks if user owns the class or is enrolled in it.
 */
export async function verifyCallerAuth(
  req: Request,
  classId?: string,
): Promise<CallerAuthContext> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return {
      isServiceRole: false,
      isAuthorized: false,
      statusCode: 401,
      errorMessage: "Missing Authorization header",
    };
  }

  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) {
    return {
      isServiceRole: false,
      isAuthorized: false,
      statusCode: 401,
      errorMessage: "Missing bearer token",
    };
  }

  // 1. Check if caller is using Service Role Key (Backend Server / Admin)
  if (supabaseSecretKey && token === supabaseSecretKey) {
    return {
      isServiceRole: true,
      isAuthorized: true,
    };
  }

  // 2. Otherwise verify user JWT token via request-scoped auth client
  const authClient = getAuthClient(authHeader);
  const {
    data: { user },
    error: userError,
  } = await authClient.auth.getUser(token);

  if (userError || !user) {
    return {
      isServiceRole: false,
      isAuthorized: false,
      statusCode: 401,
      errorMessage: `Unauthorized: ${userError?.message || "Invalid token"}`,
    };
  }

  // 3. If classId is specified, check access permission on the class
  if (classId) {
    // Check if user is the actual teacher owner (RLS on `classes` also allows enrolled students)
    const { data: ownedClass, error: classError } = await authClient
      .from("classes")
      .select("id")
      .eq("id", classId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (classError) {
      return {
        isServiceRole: false,
        userId: user.id,
        isAuthorized: false,
        statusCode: 500,
        errorMessage: "Failed to verify class ownership",
      };
    }

    if (ownedClass) {
      return {
        isServiceRole: false,
        userId: user.id,
        isTeacher: true,
        isAuthorized: true,
      };
    }

    // Check if user is an enrolled student (explicitly scoped to user.id to avoid PGRST116)
    const { data: enrolledStudent, error: enrollmentError } = await authClient
      .from("class_students")
      .select("class_id")
      .eq("class_id", classId)
      .eq("student_id", user.id)
      .maybeSingle();

    if (enrollmentError) {
      return {
        isServiceRole: false,
        userId: user.id,
        isAuthorized: false,
        statusCode: 500,
        errorMessage: "Failed to verify class enrollment",
      };
    }

    if (enrolledStudent) {
      return {
        isServiceRole: false,
        userId: user.id,
        isTeacher: false,
        isAuthorized: true,
      };
    }

    return {
      isServiceRole: false,
      userId: user.id,
      isTeacher: false,
      isAuthorized: false,
      statusCode: 403,
      errorMessage: "Forbidden: You do not have permission for this class.",
    };
  }

  return {
    isServiceRole: false,
    userId: user.id,
    isAuthorized: true,
  };
}
