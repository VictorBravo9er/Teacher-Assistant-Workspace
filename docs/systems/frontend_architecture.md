# Frontend Architecture & Component Subsystem

The **Frontend Subsystem** is a Single-Page Application (SPA) built with **React 19**, **TypeScript** (strict mode), **Vite**, and **Tailwind CSS**. It provides an intuitive workspace for educators to manage classes, construct curriculum rubrics, review student work with AI-assisted grading, and visualize learning analytics.

---

## 1. Directory Structure & Layering

```
frontend/src/
├── main.tsx                    # React root entrypoint mounting App with AuthProvider
├── App.tsx                     # Top-level view routing (LandingPage -> AuthPage -> ClassApp / StudentApp)
├── index.css                   # Global Tailwind directives, scrollbars, and design system variables
├── views/                      # Primary full-screen view containers
│   ├── LandingPage.tsx         # Public marketing, feature overview, and login entry
│   ├── AuthPage.tsx            # Supabase Auth login, signup, and password recovery forms
│   ├── ClassApp.tsx            # Master educator workspace with sidebar navigation
│   └── StudentApp.tsx          # Dedicated student portal (course selector, coursework, turn-in, grades)
├── features/                   # Domain-driven feature modules
│   ├── classroom/              # Class detail tabs, materials, instructions, gradebook, rubrics
│   ├── students/               # Student roster, attendance manager, report cards, submission grading
│   ├── student-portal/         # Student self-service interactions (StudentTurnInModal)
│   ├── calendar/               # Academic schedule & milestone calendar (CalendarView)
│   ├── ai-assistant/           # Interactive RAG copilot, AI diagnostic review diffs, visualizer widgets
│   └── account/                # User profile, institute configuration, and workspace settings
├── components/                 # Three-tier reusable UI components
│   ├── layout/                 # High-level workspace layout (Sidebar, CommandPalette)
│   ├── shared/                 # Composite components (BrandLogo, CustomDialogs, MultiSelect, InstituteAutocompleteField, InteractiveGradingSimulator)
│   └── ui/                     # Atomic primitives (Button, Badge, Card, Input, Modal, barrel index)
├── hooks/                      # Custom React state and business logic hooks
│   ├── useWorkspaceData.ts     # Workspace-wide data fetching (institutes, classes, templates)
│   ├── useClassOperations.ts   # Active class CRUD mutations (materials, students, gradebook, attendance)
│   ├── useAIChat.ts            # Chat stream state, session history, and prompt orchestration
│   └── useTheme.ts             # Theme management (dark/light mode, custom color schemes)
├── contexts/                   # React context providers
│   └── AuthContext.tsx         # Supabase authentication session lifecycle
├── services/                   # Typed API service clients connecting to Supabase and FastAPI
│   ├── classService.ts         # Class, template, and enrollment queries
│   ├── studentService.ts       # Student directory, submissions, attendance, and scores
│   ├── studentPortalService.ts # Student portal data access (enrolled classes, assignments, turn-in)
│   ├── materialService.ts      # Curriculum resources, blob uploads, and text extraction
│   ├── announcementService.ts  # Announcement notices CRUD and pinning
│   ├── notificationService.ts  # Notification dispatch via Resend Edge Functions & audit logs
│   ├── instructionService.ts   # System personas, guidelines, and rubrics
│   ├── templateService.ts      # Curriculum template instantiation
│   ├── instituteService.ts     # Educational institute directory with 1-hr TTL client cache
│   └── chatService.ts          # Backend /api/chat communication client
├── lib/                        # Shared utility libraries
│   ├── supabase.ts             # Initialized Supabase client instance
│   ├── storage.ts              # LocalStorage cache wrapper (secureStorage) and upload helpers
│   ├── studentCalculations.ts  # Gradebook statistics, GPA conversions, and tier logic
│   ├── logger.ts               # Namespaced colored console logging with performance timers
│   └── themeStyles.ts          # Dynamic Tailwind style mapping utilities
├── data/                       # Static reference datasets
│   └── geography.ts            # Indian states, union territories, and districts reference data
└── types/                      # Domain and schema type definitions
    ├── main.ts                 # Application domain models, interfaces, and unions
    └── db.ts                   # Read-only auto-generated Supabase PostgreSQL database types
```

---

## 2. Top-Level State Flow & View Routing

The application uses declarative state routing coordinated in `App.tsx` and `AuthContext.tsx`. Authenticated sessions are role-branched: users with role `'student'` are routed to the dedicated `StudentApp.tsx` portal, while educators (`'teacher'` or default) are routed to the full `ClassApp.tsx` workspace.

```mermaid
%%{init: {'flowchart': {'curve': 'linear'}}}%%
flowchart TD
    Init["App Launch"] --> AuthCheck{"AuthContext: Check Active Session"}
    
    AuthCheck -- "No Session" --> LandingView["LandingPage.tsx (Public Showcase)"]
    LandingView -- "Click Login / Signup" --> AuthView["AuthPage.tsx (Supabase Auth Forms)"]
    
    AuthCheck -- "Active Session Found" --> RoleBranch{"User Role Check"}
    AuthView -- "Successful Login" --> RoleBranch
    
    RoleBranch -- "role === 'teacher'" --> ClassWorkspace["ClassApp.tsx (Educator Workspace)"]
    RoleBranch -- "role === 'student'" --> StudentPortal["StudentApp.tsx (Student Portal)"]
    
    subgraph ClassAppViews["ClassApp.tsx Navigation Modes"]
        ClassDetailsTab["Class Details (Materials, Instructions, Announcements)"]
        GradebookTab["Gradebook Matrix (Submissions & Scores)"]
        StudentsTab["Student Directory (Profiles & Attendance)"]
        TemplatesTab["Curriculum Templates (Blueprint Library)"]
        AIChatDrawer["AI Copilot Drawer (RAG Assistant)"]
        ClassCalendarTab["Calendar (Deadlines & Schedule)"]
    end

    subgraph StudentAppViews["StudentApp.tsx Sub-Tabs"]
        StudentAssignments["Assignments (Turn-In & Status Badges)"]
        StudentCoursework["Coursework (Files, URLs, Notes)"]
        StudentAnnouncements["Announcements (Class Feed)"]
        StudentCalendar["Calendar (Due Dates & Events)"]
        StudentGrades["Grades (Evaluations & Feedback)"]
    end

    ClassWorkspace --> ClassDetailsTab
    ClassWorkspace --> GradebookTab
    ClassWorkspace --> StudentsTab
    ClassWorkspace --> TemplatesTab
    ClassWorkspace --> AIChatDrawer
    ClassWorkspace --> ClassCalendarTab

    StudentPortal --> StudentAssignments
    StudentPortal --> StudentCoursework
    StudentPortal --> StudentAnnouncements
    StudentPortal --> StudentCalendar
    StudentPortal --> StudentGrades
```

---

## 3. Core Feature Modules

### 3.1 Classroom Management (`features/classroom/`)
- **`ClassDetails.tsx`**: Central hub displaying class metadata, syllabus materials (3-mode creation: `File`, `URL`, `Text`), active AI instructions, class announcements, and quick action bars. Profile Edit/Save/Cancel controls (`class-profile-edit-button`, `class-profile-save-button`, `class-profile-cancel-button`) reside directly inside the **Class Profile** tab header (`class-details-tab-profile`), while CRUD buttons for **Materials** (`materials-upload-file-button`, remove `Trash2`) and **Class Guidelines** (`instructions-new-guideline-button`, delete `Trash2`) are always visible. Profile inputs maintain a fixed box model (`border rounded-md px-1.5 py-1` / `min-h-[38px]`) across view and edit modes, swapping only border/background colors (`transition-colors`) for zero layout shift. Assessment creation enforces `to_be_scored = false OR (due_at IS NOT NULL AND max_score IS NOT NULL)` before dispatch, and `notify-material` fires only after `public.materials` persistence (`newMat.id`).
- **`CreateClassModal.tsx`**: Multi-step modal for creating new classes from scratch or cloning reusable templates (selecting Fork / Independent Copies vs Shared Reference for template materials).
- **`GradebookMatrix.tsx`**: Realtime spreadsheet-style matrix cross-referencing enrolled students against assigned materials, displaying current scores, submission badges (`Submitted`, `Evaluated`, `Graded`), and class averages. *(Proposed misconception review badges from `/api/misconceptions/proposed` are backend-ready and pending frontend integration.)*
- **`MaterialPreviewModal.tsx`**: Interactive polymorphic previewer displaying files (via signed URLs from `get-material-url`), external URLs, and native inline text content. *(AI syllabus insights panel via `get_material_ai_insights()` is pending UI wiring.)*
- **`RubricBuilderModal.tsx`**: Visual rubric builder allowing teachers to construct multi-criterion rubrics with custom point weights and Public vs. Class-Private criterion scoping, persisting to `materials.rubric_criteria` and `class_materials.custom_rubric_criteria`.

---

### 3.2 Student Portfolios & Assessment (`features/students/`)
- **`StudentRegister.tsx`**: Comprehensive student directory with performance tier badges (`High`, `Average`, `At Risk`, `Unassessed`) and 0ms optimistic student enrollment/invitation cards (`"Inviting..."`).
- **`StudentDetailModal.tsx`**: 360-degree student portfolio showing cumulative score, assignment history, attendance rate, accommodation `customFields`, and a section-scoped `Edit / Save / Cancel` toggle (`student-detail-edit-dossier-button`, `student-detail-save-dossier-button`, `student-detail-cancel-dossier-button`) governing **Contact Dossier** and **Family & Guardians**. *(Concept gap integration via `get_student_concept_gaps()` is pending UI wiring.)*
- **`AttendanceManagerModal.tsx`**: Fast daily roll-call modal supporting quick status marking (`Present`, `Absent`, `Late`, `Excused`) with aggregate attendance rate recalculation via `calculateAttendanceRate(records, lateWeight = 0.5)`: `(Present + Excused + lateWeight * Late) / Total * 100`.
- **`ReportCardModal.tsx`**: Printable and exportable student report card generator compiling grades, attendance records, teacher comments, and printable PDF layouts (`@media print` targeting `#report-card-printable`, `print-color-adjust: exact`, `print-avoid-break`, and temporarily setting `document.title` to `Report_Card_<Student>_<Course>` for clean PDF filenames).
- **`SubmissionGradingModal.tsx`**: Side-by-side grading workbench allowing teachers to review student work (File/URL/Text, with `getSubmissionDownloadUrl` safely ignoring `grade://`, `text://`, and empty paths), adjust criterion scores, author student feedback, and trigger `"Diagnose with AI"` *(currently runs a local heuristic stub before opening `AIDiagnosticDiffModal.tsx`; live `/api/grade` and `get_submission_ai_diagnostic()` wiring is pending)*.
- **`StudentSubmissionUploadModal.tsx`**: Teacher-assisted submission modal allowing educators to directly upload, link, or record student assignment submissions on behalf of students.

---

### 3.3 Student Portal (`features/student-portal/` & `views/StudentApp.tsx`)
- **`StudentApp.tsx`**: Master shell for authenticated student users:
  - Enrolled course selector switching between classes.
  - Course overview banner presenting instructor contact, current score, letter grade, and performance badge.
  - Pinned announcement alert banner.
  - 5 core views: `assignments` (pending/submitted work with status badges), `coursework` (reading materials and syllabus files with signed preview/download), `announcements` (course notice feed), `calendar` (assignment deadlines and class dates), and `grades` (historical grade records and teacher feedback).
  - **`StudentPasswordModal`**: Self-service security modal enabling students invited via email/magic link to set and update their account credentials with blocking encryption progress.
- **`StudentTurnInModal.tsx`**: Interactive turn-in modal allowing students to submit assignment work via direct file attachment (uploaded to `student-submissions` storage bucket), external URL link, or native written text response, with 0ms optimistic status badge reflection.

---

### 3.4 Academic Calendar (`features/calendar/`)
- **`CalendarView.tsx`**: Zero-dependency interactive monthly calendar module aggregating `materials.due_at` assignment deadlines, `attendance_records` class session dates, and published course announcements with day-inspection drawers, shared across both educator (`ClassDetails`) and student (`StudentApp`) views.

---

### 3.5 AI Assistant & Visualizer (`features/ai-assistant/`)
- **`RAGClass.tsx`**: Interactive AI Copilot drawer (default workspace layout opens in `'details-only'` mode until toggling Split View / Chat Only in `ClassApp.tsx`) providing conversational pedagogical assistance, lesson planning recommendations, quick prompt chips, and Markdown session export.
- **`AIDiagnosticDiffModal.tsx`**: Visual diff modal presenting side-by-side comparison between existing student grades and AI-recommended rubric evaluations before publishing to the gradebook.
- **`Visualizer.tsx`**: Dynamic widget renderer supporting student rankings (`ranking`), longitudinal milestone timelines (`timeline`), topic mastery heatmaps (`heatmap` using `{ topic, mastery }`), and metric KPI cards (`stats`; `'charts'` and `'radar'` payloads currently fall back to the `'stats'` card layout).

---

### 3.6 Reusable Component Hierarchy (`components/`)
The application defines a three-tier modular component architecture:
1. **Layout Components (`components/layout/`)**:
   - **`Sidebar.tsx`**: Collapsible left navigation rail managing class list, template shortcuts, theme toggles, and user profile drawer with double-fire guarded class renaming.
   - **`CommandPalette.tsx`**: Global spotlight modal (`Ctrl+K` / `Cmd+K`) providing instant fuzzy navigation across classes, students, materials, and quick actions.
2. **Shared Composite Components (`components/shared/`)**:
   - **`BrandLogo.tsx`**: Vector brand mark and logo typography.
   - **`CustomDialogs.tsx`**: Standardized dialog primitives including `ConfirmModal`, `AlertModal`, and `LoadingOverlay` with blocking progress bars.
   - **`InstituteAutocompleteField.tsx`**: Multi-token fuzzy search component querying institute directories backed by 1-hour client-side TTL caching.
   - **`InteractiveGradingSimulator.tsx`**: 3D interactive pedagogical simulation widget rendered on the marketing showcase.
   - **`MultiSelect.tsx`**: Accessible multi-select pill tag picker for teaching styles, assessment preferences, and categorizations.
3. **Atomic UI Primitives (`components/ui/`)**:
   - `Button.tsx`, `Badge.tsx`, `Card.tsx`, `Input.tsx`, `Modal.tsx` (with portal backdrop blur and Escape listener), and barrel export `index.ts`.

---

## 4. Custom React Hooks & State Management

```mermaid
%%{init: {'flowchart': {'curve': 'linear'}}}%%
flowchart LR
    subgraph CustomHooks["Custom React Hooks"]
        HookWorkspace["useWorkspaceData()"]
        HookClass["useClassOperations()"]
        HookChat["useAIChat()"]
        HookTheme["useTheme()"]
    end

    subgraph ServiceLayer["Typed Service Layer"]
        SvcClass["classService"]
        SvcStudent["studentService"]
        SvcMat["materialService"]
        SvcChat["chatService (Supabase chat_sessions)"]
        SvcPortal["studentPortalService"]
        SvcAnn["announcementService"]
        SvcNotif["notificationService"]
    end

    subgraph BackendTargets["Remote Backends"]
        SupaPostgres[("Supabase PostgreSQL (via PostgREST)")]
        FastAPIBackend["FastAPI Backend (/api/chat)"]
        EdgeFunctions["Supabase Edge Functions (Resend Email dispatches)"]
    end

    HookWorkspace --> SvcClass
    HookClass --> SvcClass
    HookClass --> SvcStudent
    HookClass --> SvcMat
    HookClass --> SvcAnn
    HookClass --> SvcNotif
    HookChat -->|Direct fetch /api/chat| FastAPIBackend
    HookChat -->|Session Persistence| SvcChat

    SvcClass --> SupaPostgres
    SvcStudent --> SupaPostgres
    SvcMat --> SupaPostgres
    SvcPortal --> SupaPostgres
    SvcAnn --> SupaPostgres
    SvcChat --> SupaPostgres
    SvcNotif --> EdgeFunctions
```

### Hook & Context Invariants:
0. **`AuthContext`**:
   - `useAuth()` throws outside `<AuthProvider>`; persists JWT sessions via Supabase's `localStorage` adapter; subscribes to `onAuthStateChange` so login, logout, and token refresh propagate immediately.
   - `themeStyles.ts` serves as the Tier 3 Tailwind style dictionary (`STYLES.modalBackdrop`, `STYLES.inputBase`, `STYLES.cardSurface`, `STYLES.badgePill`) to prevent class drift across components.
1. **`useWorkspaceData`**:
   - Fetches and caches the user's institutes, active classes, and curriculum templates on login.
   - Manages active institute and class selection states.
2. **`useClassOperations`**:
   - Manages granular data for the active class (students roster, linked materials, class instructions, running submissions, attendance records).
   - Exposes clean mutation handlers (`handleAddMaterialInClass`, `handleDeleteMaterialInClass`, `handleAddInstructionInClass`, `handleDeleteInstructionInClass`, `handleUpdateClass`) with optimistic UI updates, error rollbacks, and post-persistence `notificationService.notifyMaterial(newMat.id, wsId, 'published', false)` dispatch when `notifyStudents` is enabled.
3. **`useAIChat`**:
   - Manages active chat thread messages, session history persistence via `chatService`, and contextual prompt submission (`POST /api/chat` via `fetch`, awaiting full JSON responses; SSE token streaming, `class_id` injection, and soft-warning confirmation retries are pending frontend wiring).
4. **`useTheme`**:
   - Controls application light/dark/system theme toggles, synchronizing `.dark` class on root `<html>`, `localStorage` (`didactiq_theme` with legacy fallback to `teach_and_learn_theme` and `edu_rag_theme`), and OS `prefers-color-scheme`.
   - Binds to ergonomic design tokens in `index.css`: WCAG-compliant high-contrast slate borders (`#CBD5E1` in light, `#475569` in dark), softened non-glare dark canvas (`#0F172A` / `#1E293B`), and scaled typography (`text-sm` inputs/buttons, `text-xs` badges/labels) optimized for extended reading by educators across all demographics.

---

## 5. Optimistic Mutations & Blocking Progress Indicators (Plans 11 & 12)

The frontend splits data mutations into two deterministic UX patterns based on payload determinism and browser-originated stream dependencies:

### 5.1 Optimistic UI + Background Promise + Snapshot Rollback (0ms Perceived Latency)
For deterministic metadata, roster, grading, attendance, and broadcast operations:
- **Ref-Synchronized State (`classItemRef` & `classesRef`)**: Mutable React refs in `StudentRegister.tsx` and `useClassOperations.ts` track the latest state across concurrent background promises, preventing stale closure overwrites when multiple rapid actions fire simultaneously.
- **Pending Visual Badges (`isPending?: boolean`)**: Temporary optimistic entries (`id: crypto.randomUUID()`, `isPending: true`) render immediately with subtle status pills (`"Inviting..."`, `"Publishing..."`, etc.) while the Edge Function or PostgREST call resolves in the background.
- **Snapshot Rollback**: Every background promise captures a pre-mutation state snapshot (`previousState`) and restores it automatically alongside an error toast (`showToast(..., 'error')`) if the network request fails.
- **Applied Flows**:
  1. Student Enrollment & Invitation (`StudentRegister.tsx`)
  2. Daily Attendance Bulk Logger (`AttendanceManagerModal.tsx`)
  3. Class Announcements & Resend Broadcasts (`ClassDetails.tsx`)
  4. Rubric Grading & Rapid Scoring (`SubmissionGradingModal.tsx` & `StudentRegister.tsx`)
  5. Student Portal Turn-In State Reflection (`StudentApp.tsx`, Text/URL submissions in `StudentTurnInModal.tsx` & `StudentSubmissionUploadModal.tsx`)
  6. Prompting Rubrics / Instructions Add & Delete (`useClassOperations.ts`)
  7. Class Archiving, Renaming, Material Unlinking & URL Material Addition (`useClassOperations.ts`)
  8. Student Expulsion / Removal (`StudentRegister.tsx`)

### 5.2 Blocking Progress Bars & Wait Notices (`@[Quote]` Non-Optimistic Flows)
For operations where browser cancellation or premature tab closure corrupts state or aborts active byte streams:
- **Binary File Uploads** (`ClassApp.tsx` via `CustomDialogs.tsx`, `StudentTurnInModal.tsx`, `StudentSubmissionUploadModal.tsx`):
  - Displays an asymptotic progress bar (`15% → 92% → 100%`) with formatted file size (`MB`/`KB`), disables backdrop/Escape dismissal (`!isSubmitting`), and displays an explicit warning not to close or refresh the browser window while uploading to Supabase Storage.
- **Account Password Updates & Sensitive Authentication** (`AuthPage.tsx`, `StudentApp.tsx`, `AccountModals.tsx`):
  - Renders an indeterminate security progress bar (`"Encrypting credentials and refreshing session tokens — please wait..."`) and locks form inputs until Supabase Auth finishes rotating session tokens.

### 5.3 Decoupled Local State Sync vs. Database Persistence & Buffered Dossier Editing
- **Column-Filtered Class Updates (`useClassOperations.handleUpdateClass` & `classService.updateClass`)**:
  - `handleUpdateClass` checks whether `updatedFields` includes any persisted `public.classes` columns before calling `classService.updateClass`, and `classService.updateClass` short-circuits immediately when `Object.keys(dbUpdates).length === 0`. Synchronizing child collections (`students`, `materials`, `instructions`, `ragSessions`) in local React state dispatches **zero** `UPDATE public.classes` queries.
- **Buffered Student Dossier Drafts (`StudentDetailModal.tsx` & `StudentRegister.tsx`)**:
  - Contact Dossier and Family/Guardian fields (`phone`, `address`, `parentName`, `parentContact`, `parentNotes`, `statusIndicator`) are buffered in local `dossierDraft` state and persisted once via the **Save Dossier** button (`student-detail-save-dossier-button`).
  - `handleUpdateStudentDetails` forwards only `updatedFields` to `studentService.updateStudentClassData`, which splits updates into `studentUpdates` (`public.students`: `phone`, `address`, `parent_name`, `parent_contact`) and `classStudentUpdates` (`public.class_students`: `roll_number`, `parent_notes`, `custom_fields`, `performance_tier`, `current_score`, etc.), firing each query only when non-empty. This prevents submission list updates (`{ submissions }`) from firing redundant database writes.
  - Inline class renaming in `Sidebar.tsx` guards `handleSaveRename` with `renameCommittedRef` and a dirty check (`trimmed !== ws.name`) to prevent `Enter` + `onBlur` double-firing and skip unchanged class names.

---

## 6. UI Element ID Reference

For the catalog of interactive DOM `id` attributes used across testing, accessibility auditing, and feature integrations, see [`ui_element_ids.md`](./ui_element_ids.md). For the end-user guide, see [`frontend/README.md`](../../frontend/README.md).


