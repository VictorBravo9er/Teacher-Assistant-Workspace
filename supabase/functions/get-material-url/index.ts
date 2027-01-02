import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { verifyCallerAuth } from "../_shared/auth.ts";
import { corsHeaders, jsonResponse } from "../_shared/cors.ts";
import { adminSupabase } from "../_shared/supabaseAdmin.ts";

interface ContentItemRecord {
  id?: string;
  name?: string;
  type?: string;
  path?: string;
}

const NON_STORAGE_SCHEMES = ["text://", "grade://", "blob:", "data:"];

function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function isNonStoragePath(raw: string): boolean {
  const lower = raw.toLowerCase();
  return NON_STORAGE_SCHEMES.some((prefix) => lower.startsWith(prefix));
}

function isValidOwnedStoragePath(rawPath: string, ownerUserId: string): boolean {
  if (!rawPath || !ownerUserId) return false;
  if (rawPath.startsWith("/") || rawPath.includes("\\")) return false;
  if (rawPath.includes("://")) return false;
  if (hasControlChars(rawPath)) return false;

  const segments = rawPath.split("/");
  if (segments.length < 2) return false;
  if (segments.some((seg) => !seg || seg === "." || seg === "..")) return false;

  return segments[0] === ownerUserId;
}

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) return true;
  }
  return false;
}

function sanitizeDownloadFilename(rawName?: string): string {
  const base = (rawName || "download")
    .replace(/[\\/:*?"<>|]/g, "_")
    .replace(/[\r\n\t]+/g, " ")
    .trim();
  return base || "download";
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    // 1. Parse and validate request body
    let body: Record<string, unknown>;
    try {
      const parsed = await req.json();
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return jsonResponse({ error: "Invalid JSON body" }, 400);
      }
      body = parsed as Record<string, unknown>;
    } catch {
      return jsonResponse({ error: "Invalid JSON body" }, 400);
    }

    const materialId =
      typeof body.material_id === "string" ? body.material_id.trim() : "";
    const classId =
      typeof body.class_id === "string" ? body.class_id.trim() : "";
    const targetContentId =
      typeof body.content_item_id === "string"
        ? body.content_item_id.trim()
        : typeof body.content_id === "string"
          ? body.content_id.trim()
          : "";
    const shouldDownload = body.download === true;

    if (!materialId || !classId) {
      return jsonResponse({ error: "Missing material_id or class_id" }, 400);
    }

    // 2. Authenticate JWT (or service role) and verify class ownership or enrollment
    const authCtx = await verifyCallerAuth(req, classId);
    if (!authCtx.isAuthorized) {
      if (authCtx.statusCode === 500) {
        console.error("get-material-url auth check failed:", authCtx.errorMessage);
      }
      return jsonResponse(
        { error: authCtx.errorMessage || "Forbidden" },
        authCtx.statusCode || 403,
      );
    }

    // 3. Verify material is attached to the requested class & fetch class-specific custom_content
    const { data: classMaterialLink, error: linkError } = await adminSupabase
      .from("class_materials")
      .select("material_id, custom_content")
      .eq("class_id", classId)
      .eq("material_id", materialId)
      .maybeSingle();

    if (linkError) {
      console.error("get-material-url class_materials query failed:", linkError);
      return jsonResponse({ error: "Internal Server Error" }, 500);
    }

    if (!classMaterialLink) {
      return jsonResponse(
        { error: "Material is not attached to the specified class" },
        404,
      );
    }

    // 4. Fetch canonical material content, owner, and archive status
    const { data: material, error: materialError } = await adminSupabase
      .from("materials")
      .select("id, name, category, content, user_id, is_archived")
      .eq("id", materialId)
      .maybeSingle();

    if (materialError) {
      console.error("get-material-url materials query failed:", materialError);
      return jsonResponse({ error: "Internal Server Error" }, 500);
    }

    if (!material) {
      return jsonResponse({ error: "Material not found" }, 404);
    }

    if (material.is_archived && !authCtx.isTeacher && !authCtx.isServiceRole) {
      return jsonResponse({ error: "Material is archived or unavailable" }, 404);
    }

    const canonicalContent = Array.isArray(material.content)
      ? (material.content as ContentItemRecord[])
      : [];
    const customContent = Array.isArray(classMaterialLink.custom_content)
      ? (classMaterialLink.custom_content as ContentItemRecord[])
      : [];
    const contentArray = [...canonicalContent, ...customContent];

    if (contentArray.length === 0) {
      return jsonResponse(
        { error: "No content items found for this material" },
        404,
      );
    }

    // 5. Locate target content item (prefer File items when no explicit item ID is supplied)
    const item = targetContentId
      ? contentArray.find((c) => c?.id === targetContentId)
      : contentArray.find((c) => c?.type === "File") || contentArray[0];

    if (!item) {
      return jsonResponse(
        { error: `Content item '${targetContentId}' not found in material` },
        404,
      );
    }

    const itemPath = typeof item.path === "string" ? item.path.trim() : "";

    // Reject non-downloadable virtual items (e.g., Text notes, grade logs, blob/data URIs)
    if (item.type === "Text" || (itemPath && isNonStoragePath(itemPath))) {
      return jsonResponse(
        {
          error:
            "Selected content item is not a downloadable file or external URL",
        },
        400,
      );
    }

    // If external URL, validate protocol and return direct link
    if (
      item.type === "URL" ||
      itemPath.toLowerCase().startsWith("http://") ||
      itemPath.toLowerCase().startsWith("https://")
    ) {
      if (!isValidHttpUrl(itemPath)) {
        return jsonResponse(
          { error: "Unsupported or unsafe external URL scheme" },
          400,
        );
      }

      return jsonResponse({
        signedUrl: itemPath,
        materialId,
        contentItemId: item.id,
        path: itemPath,
        name: item.name,
        type: item.type,
        items: [
          {
            id: item.id,
            name: item.name,
            signedUrl: itemPath,
            path: itemPath,
          },
        ],
      });
    }

    if (!itemPath) {
      return jsonResponse(
        { error: "Material content item path is missing" },
        404,
      );
    }

    // Prevent path traversal and cross-tenant signing when using adminSupabase
    if (!isValidOwnedStoragePath(itemPath, material.user_id)) {
      console.error("get-material-url rejected invalid storage path", {
        materialId,
        classId,
        contentItemId: item.id,
      });
      return jsonResponse(
        { error: "Invalid material storage path" },
        403,
      );
    }

    // 6. Generate signed URL from 'class-materials' bucket (1 hour / 3600s expiry)
    const signOptions = shouldDownload
      ? { download: sanitizeDownloadFilename(item.name || material.name) }
      : undefined;

    const { data: signedData, error: signedError } = await adminSupabase.storage
      .from("class-materials")
      .createSignedUrl(itemPath, 3600, signOptions);

    if (signedError || !signedData?.signedUrl) {
      console.error("get-material-url createSignedUrl failed:", signedError);
      return jsonResponse({ error: "Failed to generate signed URL" }, 500);
    }

    return jsonResponse({
      signedUrl: signedData.signedUrl,
      materialId,
      contentItemId: item.id,
      path: itemPath,
      name: item.name,
      type: item.type,
      items: [
        {
          id: item.id,
          name: item.name,
          signedUrl: signedData.signedUrl,
          path: itemPath,
        },
      ],
    });
  } catch (error) {
    console.error("Get Material URL Error:", error);
    return jsonResponse({ error: "Internal Server Error" }, 500);
  }
});
