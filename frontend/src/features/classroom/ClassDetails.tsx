import React, { useCallback, useEffect, useState } from "react";
import { LoadingOverlay, PromptModal } from "@/components/shared/CustomDialogs";
import { MultiSelect } from "@/components/shared/MultiSelect";
import { announcementService } from "@/services/announcementService";
import { materialService } from "@/services/materialService";
import { notificationService } from "@/services/notificationService";
import { Constants } from "@/types/db";
import type {
  Announcement,
  AssessmentPreference,
  ClassModel,
  ContentCategory,
  ContentItem,
  ExperienceLevel,
  Instruction,
  InstructionType,
  Material,
  RubricCriterion,
  TeachingStyle,
} from "@/types/main";
import { formatEnumLabel } from "@/utils/enumFormatters";
import { getEnumTooltip } from "@/utils/enumTooltips";

// Lazy-loaded sub-features and modals for optimized classroom payload
const CalendarView = React.lazy(
  () => import("@/features/calendar/CalendarView"),
);
const MaterialPreviewModal = React.lazy(
  () => import("@/features/classroom/MaterialPreviewModal"),
);
const RubricBuilderModal = React.lazy(
  () => import("@/features/classroom/RubricBuilderModal"),
);

import {
  Award,
  Bell,
  BookMarked,
  BookOpen,
  Building2,
  Calendar,
  Download,
  Edit3,
  Eye,
  FileText,
  Globe,
  History,
  Info,
  Link2,
  Lock,
  Paperclip,
  Pin,
  Plus,
  PlusCircle,
  Save,
  Send,
  Sliders,
  Trash2,
  X,
} from "lucide-react";
import { Badge, Button } from "@/components/ui";

interface ClassDetailsProps {
  classItem: ClassModel;
  isEditMode: boolean;
  onUpdateClass: (id: string, updates: Partial<ClassModel>) => void;
  onAddMaterial: (
    wsId: string,
    mat: Omit<Material, "id" | "uploadDate">,
    file?: File,
    notifyStudents?: boolean,
  ) => void;
  onDeleteMaterial: (wsId: string, matId: string) => void;
  onAddInstruction: (wsId: string, prompt: Omit<Instruction, "id">) => void;
  onDeleteInstruction: (wsId: string, promptId: string) => void;
  onTriggerToast: (text: string) => void;
  activeSubTab?:
    | "profile"
    | "materials"
    | "prompts"
    | "announcements"
    | "calendar";
  onSubTabChange?: (
    tab: "profile" | "materials" | "prompts" | "announcements" | "calendar",
  ) => void;
  onStartEdit?: () => void;
  onSaveEdit?: () => void;
  onCancelEdit?: () => void;
}

export default function ClassDetails({
  classItem,
  isEditMode,
  onUpdateClass,
  onAddMaterial,
  onDeleteMaterial,
  onAddInstruction,
  onDeleteInstruction,
  onTriggerToast,
  activeSubTab: externalSubTab,
  onSubTabChange,
  onStartEdit,
  onSaveEdit,
  onCancelEdit,
}: ClassDetailsProps) {
  const [internalSubTab, setInternalSubTab] = useState<
    "profile" | "materials" | "prompts" | "announcements" | "calendar"
  >("profile");

  const activeSubTab =
    externalSubTab !== undefined ? externalSubTab : internalSubTab;
  const setActiveSubTab = (
    tab: "profile" | "materials" | "prompts" | "announcements" | "calendar",
  ) => {
    if (onSubTabChange) onSubTabChange(tab);
    setInternalSubTab(tab);
  };

  // Local form states for files/materials
  const [materialMode, setMaterialMode] = useState<"file" | "url" | "text">(
    "file",
  );
  const [newFileName, setNewFileName] = useState("");
  const [newCategory, setNewCategory] =
    useState<ContentCategory>("Study Material");
  const [newFileTags, setNewFileTags] = useState("");
  const [newFileObj, setNewFileObj] = useState<File | null>(null);
  const [newUrlString, setNewUrlString] = useState("");
  const [newTextContent, setNewTextContent] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newToBeScored, setNewToBeScored] = useState(false);
  const [newDueDate, setNewDueDate] = useState("");
  const [newMaxScore, setNewMaxScore] = useState<number>(100);
  const [showFileForm, setShowFileForm] = useState(false);

  // Local form states for reusable instructions
  const [newPromptTitle, setNewPromptTitle] = useState("");
  const [newPromptType, setNewPromptType] =
    useState<InstructionType>("System Persona");
  const [newPromptContent, setNewPromptContent] = useState("");
  const [showPromptForm, setShowPromptForm] = useState(false);

  // Selected material for Version Log Modal
  const [selectedMaterialHistory, setSelectedMaterialHistory] =
    useState<Material | null>(null);
  const [isVersionPromptOpen, setIsVersionPromptOpen] = useState(false);

  // Material Preview & Rubric Builder states
  const [previewMaterial, setPreviewMaterial] = useState<Material | null>(null);
  const [rubricModalMaterial, setRubricModalMaterial] =
    useState<Material | null>(null);

  // Announcements state
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [isLoadingAnnouncements, setIsLoadingAnnouncements] = useState(false);
  const [newAnnTitle, setNewAnnTitle] = useState("");
  const [newAnnContent, setNewAnnContent] = useState("");
  const [newAnnPinned, setNewAnnPinned] = useState(false);
  const [newAnnNotifyStudents, setNewAnnNotifyStudents] = useState(true);
  const [newAnnNotifyParents, setNewAnnNotifyParents] = useState(false);
  const [isPostingAnn, setIsPostingAnn] = useState(false);
  const [notifyOnCreateMaterial, setNotifyOnCreateMaterial] = useState(true);

  const loadAnnouncements = useCallback(async () => {
    if (!classItem.id) return;
    try {
      setIsLoadingAnnouncements(true);
      const data = await announcementService.fetchAnnouncements(classItem.id);
      setAnnouncements(data);
    } catch (e) {
      console.error("Failed to load announcements:", e);
    } finally {
      setIsLoadingAnnouncements(false);
    }
  }, [classItem.id]);

  useEffect(() => {
    loadAnnouncements();
  }, [loadAnnouncements]);

  const handlePostAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newAnnTitle.trim();
    const content = newAnnContent.trim();
    if (!title || !content) return;

    const isPinned = newAnnPinned;
    const shouldNotifyStudents = newAnnNotifyStudents;
    const shouldNotifyParents = newAnnNotifyParents;
    const tempId = crypto.randomUUID();
    const nowIso = new Date().toISOString();

    const optimisticAnn: Announcement = {
      id: tempId,
      classId: classItem.id,
      authorId: "",
      title,
      content,
      isPinned,
      createdAt: nowIso,
      updatedAt: nowIso,
      isPending: true,
    };

    // 1. Optimistically prepend announcement and clear form immediately (0ms)
    setAnnouncements((prev) => [optimisticAnn, ...prev]);
    setNewAnnTitle("");
    setNewAnnContent("");
    setNewAnnPinned(false);

    // 2. Persist announcement and dispatch Resend notifications in background
    announcementService
      .createAnnouncement(classItem.id, {
        title,
        content,
        isPinned,
      })
      .then((created) => {
        setAnnouncements((prev) =>
          prev.map((a) =>
            a.id === tempId ? { ...created, isPending: false } : a,
          ),
        );
        if (shouldNotifyStudents) {
          void notificationService.notifyAnnouncement(
            created.id,
            classItem.id,
            shouldNotifyParents,
          );
          onTriggerToast("Announcement posted. Notification emails queued.");
        } else {
          onTriggerToast("Announcement posted successfully.");
        }
      })
      .catch((err: unknown) => {
        setAnnouncements((prev) => prev.filter((a) => a.id !== tempId));
        setNewAnnTitle(title);
        setNewAnnContent(content);
        setNewAnnPinned(isPinned);
        const msg = err instanceof Error ? err.message : String(err);
        onTriggerToast(`Failed to post announcement: ${msg}`);
      });
  };

  const handleDeleteAnnouncement = (id: string) => {
    const previousAnns = [...announcements];
    setAnnouncements((prev) => prev.filter((a) => a.id !== id));

    announcementService
      .deleteAnnouncement(id)
      .then(() => {
        onTriggerToast("Announcement removed.");
      })
      .catch((err: unknown) => {
        setAnnouncements(previousAnns);
        const msg = err instanceof Error ? err.message : String(err);
        onTriggerToast(`Failed to delete announcement: ${msg}`);
      });
  };

  const handleSaveRubric = (
    materialId: string,
    criteria: RubricCriterion[],
    maxScore: number,
  ) => {
    const updated = classItem.materials.map((m) =>
      m.id === materialId
        ? { ...m, rubricCriteria: criteria, maxScore, toBeScored: true }
        : m,
    );
    onUpdateClass(classItem.id, { materials: updated });
  };

  const handleCreateMaterial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFileName.trim()) return;

    if (materialMode === "file" && !newFileObj) {
      if (onTriggerToast) onTriggerToast("Please select a file to attach.");
      return;
    }
    if (materialMode === "url" && !newUrlString.trim()) {
      if (onTriggerToast)
        onTriggerToast("Please provide a valid web link URL.");
      return;
    }
    if (materialMode === "text" && !newTextContent.trim()) {
      if (onTriggerToast)
        onTriggerToast("Please enter the note or text content.");
      return;
    }

    const tagsArr = newFileTags
      .split(",")
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    const isScored =
      newToBeScored ||
      ["Assignment", "Test", "Exam", "Practical"].includes(newCategory);

    let contentItem: ContentItem;
    if (materialMode === "file" && newFileObj) {
      contentItem = {
        id: crypto.randomUUID(),
        name: newFileName.trim() || newFileObj.name,
        type: "File",
        path: "",
        size_bytes: newFileObj.size,
        mime_type: newFileObj.type || "application/octet-stream",
        description:
          newDescription.trim() ||
          `Uploaded document for ${newFileName.trim()}`,
      };
    } else if (materialMode === "url") {
      contentItem = {
        id: crypto.randomUUID(),
        name: newFileName.trim(),
        type: "URL",
        path: newUrlString.trim(),
        description:
          newDescription.trim() || `Web resource: ${newUrlString.trim()}`,
      };
    } else {
      contentItem = {
        id: crypto.randomUUID(),
        name: newFileName.trim(),
        type: "Text",
        path: "",
        value: newTextContent.trim(),
        description: newDescription.trim() || newTextContent.trim(),
      };
    }

    onAddMaterial(
      classItem.id,
      {
        name: newFileName.trim(),
        category: newCategory,
        content: [contentItem],
        size:
          materialMode === "file" && newFileObj
            ? `${(newFileObj.size / (1024 * 1024)).toFixed(1)} MB`
            : materialMode === "text"
              ? `${newTextContent.trim().length} chars`
              : "Web Link",
        tags: tagsArr.length > 0 ? tagsArr : ["General"],
        dueAt:
          isScored || newDueDate
            ? newDueDate || new Date(Date.now() + 7 * 86400000).toISOString()
            : undefined,
        maxScore: isScored ? newMaxScore : undefined,
        toBeScored: isScored,
      },
      materialMode === "file" ? newFileObj || undefined : undefined,
      notifyOnCreateMaterial,
    );

    setNewFileName("");
    setNewFileTags("");
    setNewFileObj(null);
    setNewUrlString("");
    setNewTextContent("");
    setNewDescription("");
    setNewDueDate("");
    setNewToBeScored(false);
    setShowFileForm(false);
  };

  const [isDownloadingMsg, setIsDownloadingMsg] = useState<string | null>(null);

  const handleDownloadFile = async (mat: Material) => {
    try {
      const targetItem =
        mat.content?.find((item) => item.type === "File") ||
        mat.content?.find((item) => item.type === "URL") ||
        mat.content?.[0];
      if (!targetItem || targetItem.type === "Text") {
        onTriggerToast(
          `No downloadable file or link is attached to ${mat.name}.`,
        );
        return;
      }

      setIsDownloadingMsg(`Generating secure link for ${mat.name}...`);
      const url = await materialService.getMaterialDownloadUrl(
        mat.id,
        classItem.id,
        targetItem.path,
        targetItem.id,
        { download: true },
      );
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err: any) {
      onTriggerToast(`Could not open file: ${err.message}`);
    } finally {
      setIsDownloadingMsg(null);
    }
  };

  const handleCreateInstruction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPromptTitle.trim() || !newPromptContent.trim()) return;

    onAddInstruction(classItem.id, {
      title: newPromptTitle.trim(),
      type: newPromptType,
      content: newPromptContent.trim(),
    });

    setNewPromptTitle("");
    setNewPromptContent("");
    setShowPromptForm(false);
  };

  return (
    <div
      id="class-details-container"
      className="rounded-2xl border border-border-color bg-surface flex flex-col h-full hover:border-muted-text/30 transition-colors overflow-hidden shadow-sm"
    >
      {/* Mini Tabs Header */}
      <div
        id="class-details-tabs"
        className="flex border-b border-border-color/80 p-1 bg-elevated/50 shrink-0"
      >
        <button
          type="button"
          id="class-details-tab-profile"
          onClick={() => setActiveSubTab("profile")}
          className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            activeSubTab === "profile"
              ? "bg-primary/10 text-primary border border-primary/20 shadow-sm"
              : "text-muted-text hover:text-secondary-text"
          }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          Class Profile
        </button>
        <button
          type="button"
          id="class-details-tab-materials"
          onClick={() => setActiveSubTab("materials")}
          className={`relative flex-1 px-2 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            activeSubTab === "materials"
              ? "bg-primary/10 text-primary border border-primary/20 shadow-sm"
              : "text-muted-text hover:text-secondary-text"
          }`}
          style={{ padding: "0.5rem 0.25rem" }}
        >
          <BookMarked className="w-3.5 h-3.5" />
          Materials
          {classItem.materials.length > 0 && (
            <span className="ml-1 px-1.5 py-0.2 bg-primary/10 text-primary text-[10px] rounded-full font-mono border border-primary/20 font-bold">
              {classItem.materials.length}
            </span>
          )}
        </button>
        <button
          type="button"
          id="class-details-tab-instructions"
          onClick={() => setActiveSubTab("prompts")}
          className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            activeSubTab === "prompts"
              ? "bg-primary/10 text-primary border border-primary/20 shadow-sm"
              : "text-muted-text hover:text-secondary-text"
          }`}
        >
          <Award className="w-3.5 h-3.5" />
          Class Guidelines
          {classItem.instructions.length > 0 && (
            <span className="ml-1 px-1.5 py-0.2 bg-secondary/15 text-secondary text-[10px] rounded-full font-mono border border-secondary/25 font-bold">
              {classItem.instructions.length}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab("announcements")}
          className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            activeSubTab === "announcements"
              ? "bg-primary/10 text-primary border border-primary/20 shadow-sm"
              : "text-muted-text hover:text-secondary-text"
          }`}
        >
          <Bell className="w-3.5 h-3.5" />
          Announcements
          {announcements.length > 0 && (
            <span className="ml-1 px-1.5 py-0.2 bg-warning/15 text-warning text-[10px] rounded-full font-mono border border-warning/25 font-bold">
              {announcements.length}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab("calendar")}
          className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            activeSubTab === "calendar"
              ? "bg-primary/10 text-primary border border-primary/20 shadow-sm"
              : "text-muted-text hover:text-secondary-text"
          }`}
        >
          <Calendar className="w-3.5 h-3.5" />
          Schedule
        </button>
      </div>

      {/* Tab Contents Area */}
      <div className="flex-1 overflow-y-auto p-4">
        {/* Profile Tab */}
        <div className={activeSubTab === "profile" ? "space-y-4" : "hidden"}>
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-primary-text font-display">
              Class Profile & Methodology
            </h4>
            {(onStartEdit || onSaveEdit || onCancelEdit) && (
              <div className="flex items-center gap-1.5">
                {isEditMode ? (
                  <>
                    <button
                      type="button"
                      id="class-profile-save-button"
                      data-element-id="top-nav-save-button"
                      onClick={onSaveEdit}
                      className="flex items-center justify-center w-7 h-7 bg-success text-white border border-success rounded-lg transition-colors cursor-pointer hover:bg-success/90 shadow-sm"
                      title="Save Class Profile Changes"
                    >
                      <Save className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      id="class-profile-cancel-button"
                      data-element-id="top-nav-cancel-button"
                      onClick={onCancelEdit}
                      className="flex items-center justify-center w-7 h-7 bg-elevated/50 hover:bg-elevated border border-border-color rounded-lg transition-colors cursor-pointer text-muted-text hover:text-primary-text shadow-sm"
                      title="Cancel Class Profile Editing"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    id="class-profile-edit-button"
                    data-element-id="top-nav-edit-button"
                    onClick={onStartEdit}
                    className="flex items-center justify-center w-7 h-7 bg-elevated/50 hover:bg-elevated border border-border-color rounded-lg transition-colors cursor-pointer text-muted-text hover:text-primary-text shadow-sm"
                    title="Edit Class Profile"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Lead Class Metrics Cards */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-surface border border-border-color rounded-xl p-3 shadow-sm">
              <span className="text-[10px] font-mono text-muted-text block uppercase">
                Institution / School
              </span>
              <input
                type="text"
                value={classItem.instituteName || ""}
                disabled={!isEditMode}
                readOnly={!isEditMode}
                onChange={(e) =>
                  onUpdateClass(classItem.id, { instituteName: e.target.value })
                }
                placeholder={
                  isEditMode ? "e.g. Lincoln High School" : "Independent"
                }
                title={classItem.instituteName || "Independent"}
                className={`w-full rounded-md px-1.5 py-1 text-xs font-semibold border focus:outline-none transition-colors mt-0.5 truncate ${
                  !isEditMode
                    ? "bg-transparent border-transparent text-primary-text cursor-default disabled:cursor-default disabled:text-primary-text disabled:opacity-100"
                    : "bg-primary/5 border-primary/30 text-primary-text focus:border-primary"
                }`}
              />
              {classItem.instituteAddress && !isEditMode && (
                <span
                  className="text-[10px] text-secondary-text block px-1.5 truncate"
                  title={classItem.instituteAddress}
                >
                  {classItem.instituteAddress}
                </span>
              )}
            </div>
            <div className="bg-surface border border-border-color rounded-xl p-3 shadow-sm">
              <span className="text-[10px] font-mono text-muted-text block uppercase">
                Curriculum Course
              </span>
              <input
                type="text"
                value={classItem.subject}
                disabled={!isEditMode}
                readOnly={!isEditMode}
                onChange={(e) =>
                  onUpdateClass(classItem.id, { subject: e.target.value })
                }
                title={classItem.subject}
                className={`w-full rounded-md px-1.5 py-1 text-xs font-semibold border focus:outline-none transition-colors mt-0.5 truncate ${
                  !isEditMode
                    ? "bg-transparent border-transparent text-primary-text cursor-default disabled:cursor-default disabled:text-primary-text disabled:opacity-100"
                    : "bg-primary/5 border-primary/30 text-primary-text focus:border-primary"
                }`}
              />
            </div>
            <div className="bg-surface border border-border-color rounded-xl p-3 shadow-sm">
              <span className="text-[10px] font-mono text-muted-text block uppercase">
                Academic Period
              </span>
              <div className="flex gap-2 mt-0.5">
                <input
                  type="text"
                  placeholder="Semester"
                  value={classItem.semester}
                  disabled={!isEditMode}
                  readOnly={!isEditMode}
                  onChange={(e) =>
                    onUpdateClass(classItem.id, { semester: e.target.value })
                  }
                  title={classItem.semester}
                  className={`w-full rounded-md px-1.5 py-1 text-xs font-semibold border focus:outline-none transition-colors truncate ${
                    !isEditMode
                      ? "bg-transparent border-transparent text-primary-text cursor-default disabled:cursor-default disabled:text-primary-text disabled:opacity-100"
                      : "bg-primary/5 border-primary/30 text-primary-text focus:border-primary"
                  }`}
                />
                <input
                  type="text"
                  placeholder="Year"
                  value={classItem.academicYear}
                  disabled={!isEditMode}
                  readOnly={!isEditMode}
                  onChange={(e) =>
                    onUpdateClass(classItem.id, {
                      academicYear: e.target.value,
                    })
                  }
                  title={classItem.academicYear}
                  className={`w-full rounded-md px-1.5 py-1 text-xs font-semibold border focus:outline-none transition-colors truncate ${
                    !isEditMode
                      ? "bg-transparent border-transparent text-primary-text cursor-default disabled:cursor-default disabled:text-primary-text disabled:opacity-100"
                      : "bg-primary/5 border-primary/30 text-primary-text focus:border-primary"
                  }`}
                />
              </div>
            </div>
          </div>

          {/* Teaching style details */}
          <div className="bg-surface border border-border-color rounded-xl p-3.5 space-y-3.5 shadow-sm">
            <div className="flex items-center gap-2 pb-2.5 border-b border-border-color">
              <Globe className="w-4 h-4 text-primary" />
              <h4 className="text-xs font-bold text-primary-text">
                Teaching Methodology & Philosophy
              </h4>
            </div>

            <div className="space-y-3">
              <div>
                <span className="text-[10px] uppercase font-mono text-muted-text mb-1 block">
                  Instructor style
                </span>
                {isEditMode ? (
                  <MultiSelect
                    id="class-profile-teaching-style-input"
                    options={[...Constants.public.Enums.teaching_style]}
                    selectedValues={classItem.teachingStyle}
                    onChange={(values) =>
                      onUpdateClass(classItem.id, {
                        teachingStyle: values as TeachingStyle[],
                      })
                    }
                    placeholder="Select teaching styles"
                  />
                ) : (
                  <div className="min-h-[38px] w-full border border-transparent rounded-md px-1.5 py-1 flex flex-wrap gap-1 items-center">
                    {classItem.teachingStyle.length > 0 ? (
                      classItem.teachingStyle.map((ts) => (
                        <span
                          key={ts}
                          title={getEnumTooltip(ts)}
                          className="cursor-help px-2 py-0.5 bg-primary/10 text-primary text-[10px] font-semibold rounded-full border border-primary/20"
                        >
                          {ts}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-secondary-text">
                        Not specified
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="class-profile-experience-level-select"
                  className="text-[10px] uppercase font-mono text-muted-text mb-1 block"
                >
                  Experience scale
                </label>
                <select
                  id="class-profile-experience-level-select"
                  value={classItem.experienceLevel}
                  disabled={!isEditMode}
                  onChange={(e) =>
                    onUpdateClass(classItem.id, {
                      experienceLevel: e.target.value as ExperienceLevel,
                    })
                  }
                  title={
                    !isEditMode
                      ? getEnumTooltip(classItem.experienceLevel)
                      : undefined
                  }
                  className={`w-full rounded-md px-1.5 py-1 text-xs border focus:outline-none transition-colors ${
                    !isEditMode
                      ? "bg-transparent border-transparent text-secondary-text cursor-default disabled:cursor-default disabled:text-secondary-text disabled:opacity-100 appearance-none pointer-events-none"
                      : "bg-primary/5 border-primary/30 text-primary-text focus:border-primary cursor-pointer"
                  }`}
                >
                  {Constants.public.Enums.experience_level.map((level) => (
                    <option key={level} value={level}>
                      {formatEnumLabel(level)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="text-[10px] uppercase font-mono text-muted-text mb-1 block">
                  Assessment Preferences
                </span>
                {isEditMode ? (
                  <MultiSelect
                    id="class-profile-assessment-preferences-input"
                    options={[...Constants.public.Enums.assessment_preference]}
                    selectedValues={classItem.assessmentPreferences || []}
                    onChange={(values) =>
                      onUpdateClass(classItem.id, {
                        assessmentPreferences: values as AssessmentPreference[],
                      })
                    }
                    placeholder="Select assessment preferences"
                  />
                ) : (
                  <div className="min-h-[38px] w-full border border-transparent rounded-md px-1.5 py-1 flex flex-wrap gap-1 items-center">
                    {(classItem.assessmentPreferences || []).length > 0 ? (
                      (classItem.assessmentPreferences || []).map((ap) => (
                        <span
                          key={ap}
                          title={getEnumTooltip(ap)}
                          className="cursor-help px-2 py-0.5 bg-secondary/10 text-secondary text-[10px] font-semibold rounded-full border border-secondary/20"
                        >
                          {ap}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-secondary-text">
                        No specific preferences.
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="class-profile-special-notes-input"
                  className="text-[10px] uppercase font-mono text-muted-text"
                >
                  Class Reminders / Notes
                </label>
                <textarea
                  id="class-profile-special-notes-input"
                  value={classItem.specialNotes || ""}
                  disabled={!isEditMode}
                  readOnly={!isEditMode}
                  onChange={(e) =>
                    onUpdateClass(classItem.id, {
                      specialNotes: e.target.value,
                    })
                  }
                  placeholder="E.g. Focus on bridging Algebra basics before Geometry exams..."
                  className={`w-full rounded-lg p-2 text-xs text-secondary-text h-14 resize-none border focus:outline-none shadow-sm transition-colors mt-0.5 ${
                    !isEditMode
                      ? "bg-surface border-border-color cursor-default opacity-85 disabled:cursor-default disabled:text-secondary-text disabled:opacity-85"
                      : "bg-primary/5 border-primary/30 focus:border-primary"
                  }`}
                />
              </div>
            </div>
          </div>

          <div className="bg-primary/5 border border-primary/20 rounded-xl p-3 flex gap-2.5">
            <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
            <p className="text-[11px] text-primary/80 leading-normal">
              Changes in this dossier automatically sync into the RAG Assistant
              scope. Chat searches will retrieve this context automatically.
            </p>
          </div>
        </div>

        {/* Materials Repository Tab */}
        <div className={activeSubTab === "materials" ? "space-y-4" : "hidden"}>
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-primary-text font-display">
              Classroom Document Repo
            </h4>
            <Button
              id="materials-upload-file-button"
              variant="secondary"
              size="xs"
              onClick={() => setShowFileForm(!showFileForm)}
              leftIcon={
                showFileForm ? (
                  <X className="w-3.5 h-3.5" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )
              }
            >
              {showFileForm ? "Cancel" : "Add Material"}
            </Button>
          </div>

          {/* Material creation form supporting File, URL, and Text */}
          {showFileForm && (
            <form
              onSubmit={handleCreateMaterial}
              className="bg-surface border border-border-color rounded-xl p-4 space-y-4 shadow-sm"
            >
              {/* Content Type Selector */}
              <div className="space-y-1.5">
                <span className="text-[10px] font-mono text-muted-text uppercase font-bold block">
                  RESOURCE FORMAT
                </span>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setMaterialMode("file")}
                    className={`py-2 text-xs font-semibold rounded-xl border flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      materialMode === "file"
                        ? "bg-primary/10 border-primary text-primary shadow-sm"
                        : "bg-elevated/40 border-border-color text-secondary-text hover:text-primary-text"
                    }`}
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                    Upload File
                  </button>
                  <button
                    type="button"
                    onClick={() => setMaterialMode("url")}
                    className={`py-2 text-xs font-semibold rounded-xl border flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      materialMode === "url"
                        ? "bg-primary/10 border-primary text-primary shadow-sm"
                        : "bg-elevated/40 border-border-color text-secondary-text hover:text-primary-text"
                    }`}
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    Web URL
                  </button>
                  <button
                    type="button"
                    onClick={() => setMaterialMode("text")}
                    className={`py-2 text-xs font-semibold rounded-xl border flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      materialMode === "text"
                        ? "bg-primary/10 border-primary text-primary shadow-sm"
                        : "bg-elevated/40 border-border-color text-secondary-text hover:text-primary-text"
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    Notes & Text
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="class-material-title-input"
                  className="text-[10px] font-mono text-muted-text block mb-1"
                >
                  RESOURCE TITLE
                </label>
                <input
                  id="class-material-title-input"
                  type="text"
                  placeholder={
                    materialMode === "file"
                      ? "Geometry_Formulas_Apx.pdf"
                      : materialMode === "url"
                        ? "Khan Academy - Differential Calculus"
                        : "Unit 3 - Lecture Summary Notes"
                  }
                  value={newFileName}
                  onChange={(e) => setNewFileName(e.target.value)}
                  className="w-full bg-elevated border border-border-color rounded-lg p-2 text-xs text-primary-text focus:outline-none focus:border-primary"
                  required
                />
              </div>

              {/* Mode-specific input */}
              {materialMode === "file" && (
                <div>
                  <label
                    htmlFor="class-material-file-input"
                    className="text-[10px] font-mono text-muted-text block mb-1"
                  >
                    CHOOSE ATTACHMENT FILE
                  </label>
                  <input
                    id="class-material-file-input"
                    type="file"
                    onChange={(e) =>
                      setNewFileObj(e.target.files ? e.target.files[0] : null)
                    }
                    className="w-full text-xs text-primary-text file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-primary/10 file:text-primary hover:file:bg-primary/20 cursor-pointer"
                    required
                  />
                </div>
              )}

              {materialMode === "url" && (
                <div>
                  <label
                    htmlFor="class-material-url-input"
                    className="text-[10px] font-mono text-muted-text block mb-1"
                  >
                    RESOURCE URL
                  </label>
                  <input
                    id="class-material-url-input"
                    type="url"
                    placeholder="https://example.com/syllabus.pdf"
                    value={newUrlString}
                    onChange={(e) => setNewUrlString(e.target.value)}
                    className="w-full bg-elevated border border-border-color rounded-lg p-2 text-xs text-primary-text focus:outline-none focus:border-primary"
                    required
                  />
                </div>
              )}

              {materialMode === "text" && (
                <div>
                  <label
                    htmlFor="class-material-text-body-input"
                    className="text-[10px] font-mono text-muted-text block mb-1"
                  >
                    TEXT / NOTE BODY
                  </label>
                  <textarea
                    id="class-material-text-body-input"
                    placeholder="Type or paste study guide, lesson notes, or reading excerpt..."
                    value={newTextContent}
                    onChange={(e) => setNewTextContent(e.target.value)}
                    rows={4}
                    className="w-full bg-elevated border border-border-color rounded-lg p-2 text-xs text-primary-text focus:outline-none focus:border-primary font-mono leading-relaxed resize-y"
                    required
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="class-material-category-select"
                    className="text-[10px] font-mono text-muted-text block mb-1"
                  >
                    RESOURCE CATEGORY
                  </label>
                  <select
                    id="class-material-category-select"
                    value={newCategory}
                    onChange={(e) => {
                      const cat = e.target.value as ContentCategory;
                      setNewCategory(cat);
                      if (
                        ["Assignment", "Test", "Exam", "Practical"].includes(
                          cat,
                        )
                      ) {
                        setNewToBeScored(true);
                      }
                    }}
                    className="w-full bg-elevated border border-border-color rounded-lg p-2 text-xs text-primary-text focus:outline-none focus:border-primary cursor-pointer"
                  >
                    {Constants.public.Enums.content_category.map((cat) => (
                      <option key={cat} value={cat}>
                        {formatEnumLabel(cat)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="class-material-tags-input"
                    className="text-[10px] font-mono text-muted-text block mb-1"
                  >
                    TAGS (COMMA SEPARATED)
                  </label>
                  <input
                    id="class-material-tags-input"
                    type="text"
                    placeholder="Geometry, Exam"
                    value={newFileTags}
                    onChange={(e) => setNewFileTags(e.target.value)}
                    className="w-full bg-elevated border border-border-color rounded-lg p-2 text-xs text-primary-text focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="class-material-description-input"
                  className="text-[10px] font-mono text-muted-text block mb-1"
                >
                  BRIEF DESCRIPTION / PEDAGOGICAL CONTEXT (OPTIONAL)
                </label>
                <input
                  id="class-material-description-input"
                  type="text"
                  placeholder="Reference chapter formulas and prerequisite concepts..."
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  className="w-full bg-elevated border border-border-color rounded-lg p-2 text-xs text-secondary-text focus:outline-none focus:border-primary"
                />
              </div>

              {/* Graded Assessment Scoring Options */}
              <div className="pt-2 border-t border-border-color/60 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={newToBeScored}
                      onChange={(e) => setNewToBeScored(e.target.checked)}
                      className="rounded border-border-color text-primary focus:ring-primary h-3.5 w-3.5"
                    />
                    <span className="text-xs font-semibold text-primary-text">
                      To be scored as graded assignment / assessment
                    </span>
                  </label>
                </div>

                {newToBeScored && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <label
                        htmlFor="class-material-due-date-input"
                        className="text-[10px] font-mono text-muted-text block mb-1"
                      >
                        DUE DATE
                      </label>
                      <input
                        id="class-material-due-date-input"
                        type="date"
                        value={newDueDate}
                        onChange={(e) => setNewDueDate(e.target.value)}
                        className="w-full bg-elevated border border-border-color rounded-lg p-2 text-xs text-primary-text focus:outline-none focus:border-primary"
                        required={newToBeScored}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="class-material-max-score-input"
                        className="text-[10px] font-mono text-muted-text block mb-1"
                      >
                        MAX SCORE
                      </label>
                      <input
                        id="class-material-max-score-input"
                        type="number"
                        min="1"
                        value={newMaxScore}
                        onChange={(e) =>
                          setNewMaxScore(parseInt(e.target.value) || 100)
                        }
                        className="w-full bg-elevated border border-border-color rounded-lg p-2 text-xs text-primary-text focus:outline-none focus:border-primary"
                        required={newToBeScored}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1 pb-1">
                <input
                  type="checkbox"
                  id="notify-students-material"
                  checked={notifyOnCreateMaterial}
                  onChange={(e) => setNotifyOnCreateMaterial(e.target.checked)}
                  className="rounded border-border-color text-primary focus:ring-primary h-3.5 w-3.5"
                />
                <label
                  htmlFor="notify-students-material"
                  className="text-xs text-secondary-text cursor-pointer select-none"
                >
                  Notify enrolled students via email
                </label>
              </div>

              <button
                type="submit"
                className="w-full bg-primary hover:bg-primary/90 text-white font-semibold text-xs py-2.5 rounded-lg transition-colors cursor-pointer shadow-sm"
              >
                Commit & Publish Material
              </button>
            </form>
          )}

          {/* Materials Grid list */}
          <div className="space-y-2.5">
            {classItem.materials.length === 0 ? (
              <div className="text-center py-6 text-muted-text text-xs font-mono border border-dashed border-border-color rounded-xl">
                No reference materials. Click &quot;Add Material&quot; to upload
                files, links, or notes.
              </div>
            ) : (
              classItem.materials.map((mat) => {
                const firstItem = mat.content && mat.content[0];
                const itemType =
                  firstItem?.type ||
                  (mat.category === "Link"
                    ? "URL"
                    : mat.category === "Note"
                      ? "Text"
                      : "File");

                return (
                  <div
                    key={mat.id}
                    className="group bg-surface border border-border-color hover:bg-elevated rounded-xl p-3 flex items-center justify-between transition-colors cursor-pointer"
                  >
                    {/* biome-ignore lint/a11y/useSemanticElements: styled flex material summary row */}
                    <div
                      role="button"
                      tabIndex={0}
                      className="flex items-center gap-3 truncate flex-1 min-w-0"
                      onClick={() => setSelectedMaterialHistory(mat)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedMaterialHistory(mat);
                        }
                      }}
                    >
                      <div className="p-2.5 bg-background rounded-lg text-muted-text group-hover:text-primary group-hover:bg-primary/10 transition-all border border-border-color shrink-0">
                        {itemType === "URL" ? (
                          <Link2 className="w-4 h-4 text-sky-500" />
                        ) : itemType === "Text" ? (
                          <BookOpen className="w-4 h-4 text-emerald-500" />
                        ) : (
                          <FileText className="w-4 h-4 text-primary" />
                        )}
                      </div>
                      <div className="truncate flex flex-col min-w-0">
                        <span className="text-xs font-medium text-primary-text truncate group-hover:text-primary-text">
                          {mat.name}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span className="text-[9px] font-mono text-muted-text uppercase">
                            {mat.category || "Study Material"}
                          </span>
                          <span className="w-1 h-1 bg-border-color rounded-full"></span>
                          <span
                            className={`text-[9px] font-mono px-1.5 py-0.2 rounded border ${
                              itemType === "URL"
                                ? "text-sky-500 bg-sky-500/10 border-sky-500/20"
                                : itemType === "Text"
                                  ? "text-emerald-500 bg-emerald-500/10 border-emerald-500/20"
                                  : "text-primary bg-primary/10 border-primary/20"
                            }`}
                          >
                            {itemType}
                          </span>
                          <span className="w-1 h-1 bg-border-color rounded-full"></span>
                          <span className="text-[9px] font-mono text-secondary-text">
                            {mat.size ||
                              (itemType === "URL" ? "Web Link" : "File")}
                          </span>
                          {mat.toBeScored && (
                            <span className="inline-flex items-center gap-0.5 text-[9px] font-mono text-amber-500 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20">
                              Graded • Max {mat.maxScore || 100} pts
                            </span>
                          )}
                          {mat.dueAt && (
                            <span className="text-[9px] font-mono text-muted-text">
                              Due {new Date(mat.dueAt).toLocaleDateString()}
                            </span>
                          )}
                          {mat.isShared && (
                            <span className="inline-flex items-center gap-0.5 text-[9px] font-mono text-primary bg-primary/10 px-1.5 py-0.5 rounded border border-primary/20">
                              <Globe className="w-2.5 h-2.5" /> Shared
                            </span>
                          )}
                          {mat.customContent &&
                            mat.customContent.length > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-[9px] font-mono text-amber-500 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20">
                                <Lock className="w-2.5 h-2.5" /> Private (+
                                {mat.customContent.length})
                              </span>
                            )}
                          {mat.customRubricCriteria &&
                            mat.customRubricCriteria.length > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-[9px] font-mono text-amber-500 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20">
                                <Sliders className="w-2.5 h-2.5" /> Augmented
                                Rubric
                              </span>
                            )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 transition-opacity">
                      <button
                        type="button"
                        onClick={() => setPreviewMaterial(mat)}
                        title="Quick In-App Document Preview"
                        className="p-1 hover:bg-primary/10 border border-transparent hover:border-primary/20 text-muted-text hover:text-primary rounded cursor-pointer transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>

                      {["Assignment", "Test", "Exam", "Practical"].includes(
                        mat.category,
                      ) && (
                        <button
                          type="button"
                          onClick={() => setRubricModalMaterial(mat)}
                          title="Design / Edit Grading Criteria"
                          className="p-1 hover:bg-primary/10 border border-transparent hover:border-primary/20 text-muted-text hover:text-primary rounded cursor-pointer transition-colors"
                        >
                          <Sliders className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDownloadFile(mat)}
                        title="Download / Open Material"
                        className="p-1 hover:bg-background border border-transparent hover:border-border-color text-muted-text hover:text-primary rounded cursor-pointer transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedMaterialHistory(mat)}
                        title="View File Version History"
                        className="p-1 hover:bg-background border border-transparent hover:border-border-color text-muted-text hover:text-primary rounded cursor-pointer transition-colors"
                      >
                        <History className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMaterial(classItem.id, mat.id)}
                        title="Remove Material from Class"
                        className="p-1 hover:bg-red-500/10 text-muted-text hover:text-red-500 rounded cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* AI Custom Instructions Tab */}
        <div className={activeSubTab === "prompts" ? "space-y-4" : "hidden"}>
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-primary-text font-display">
              Class Guidelines & Rubric Rules
            </h4>
            <Button
              id="instructions-new-guideline-button"
              variant="secondary"
              size="xs"
              onClick={() => setShowPromptForm(!showPromptForm)}
              leftIcon={
                showPromptForm ? (
                  <X className="w-3.5 h-3.5" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )
              }
            >
              {showPromptForm ? "Cancel" : "New Guideline"}
            </Button>
          </div>

          {/* Prompt design form */}
          {showPromptForm && (
            <form
              onSubmit={handleCreateInstruction}
              className="bg-surface border border-border-color rounded-xl p-3.5 space-y-3 shadow-sm"
            >
              <div>
                <label
                  htmlFor="class-instruction-title-input"
                  className="text-[10px] font-mono text-muted-text block"
                >
                  INSTRUCTION TITLE
                </label>
                <input
                  id="class-instruction-title-input"
                  type="text"
                  placeholder="Socratic Equation Prompts"
                  value={newPromptTitle}
                  onChange={(e) => setNewPromptTitle(e.target.value)}
                  className="w-full bg-elevated border border-border-color rounded-lg p-2 text-xs text-primary-text focus:outline-none focus:border-secondary"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="class-instruction-type-select"
                  className="text-[10px] font-mono text-muted-text block"
                >
                  GUIDELINE TYPE
                </label>
                <select
                  id="class-instruction-type-select"
                  value={newPromptType}
                  onChange={(e) =>
                    setNewPromptType(e.target.value as InstructionType)
                  }
                  className="w-full bg-elevated border border-border-color rounded-lg p-2 text-xs text-primary-text focus:outline-none focus:border-secondary cursor-pointer"
                >
                  {Constants.public.Enums.instruction_type.map((typeOption) => (
                    <option key={typeOption} value={typeOption}>
                      {formatEnumLabel(typeOption)}
                    </option>
                  ))}
                </select>
                {getEnumTooltip(newPromptType) && (
                  <p className="text-[11px] text-muted-text italic mt-1 bg-surface/50 p-2 rounded border border-border-color/50">
                    💡 {getEnumTooltip(newPromptType)}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="class-instruction-content-input"
                  className="text-[10px] font-mono text-muted-text block"
                >
                  GUIDELINE CONTENT
                </label>
                <textarea
                  id="class-instruction-content-input"
                  placeholder="Specify instructional guidelines, rubric criteria, or classroom marking preferences..."
                  value={newPromptContent}
                  onChange={(e) => setNewPromptContent(e.target.value)}
                  className="w-full bg-elevated border border-border-color rounded-lg p-2 text-xs text-primary-text h-20 resize-none focus:outline-none focus:border-secondary"
                  required
                />
              </div>

              <button
                type="submit"
                className="w-full bg-secondary hover:bg-secondary/90 text-white font-semibold text-xs py-2 rounded-lg transition-colors cursor-pointer"
              >
                Save Guideline Rule
              </button>
            </form>
          )}

          {/* Prompts list */}
          <div className="space-y-3">
            {classItem.instructions.length === 0 ? (
              <div className="text-center py-6 text-muted-text text-xs font-mono border border-dashed border-border-color rounded-xl">
                No criteria instructions flagged. Using standard grading rules.
              </div>
            ) : (
              classItem.instructions.map((inst) => (
                <div
                  key={inst.id}
                  className="bg-surface border border-border-color rounded-xl p-3.5 space-y-2 shadow-sm transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span
                      title={getEnumTooltip(inst.type)}
                      className="text-[10px] uppercase font-mono px-2 py-0.5 bg-background text-secondary border border-secondary/30 rounded-full font-semibold cursor-help"
                    >
                      {formatEnumLabel(inst.type)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteInstruction(classItem.id, inst.id)}
                      className="text-muted-text hover:text-red-500 p-1 rounded hover:bg-background transition-colors cursor-pointer"
                      title="Delete Guideline"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <h5 className="text-xs font-bold text-primary-text">
                    {inst.title}
                  </h5>
                  <p className="text-[11px] text-secondary-text leading-relaxed font-mono whitespace-pre-line bg-elevated rounded-lg p-2 border border-border-color">
                    {inst.content}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Announcements Tab */}
        <div
          className={activeSubTab === "announcements" ? "space-y-4" : "hidden"}
        >
          {/* Post Announcement Composer Card */}
          <div className="bg-surface border border-border-color rounded-2xl p-4 shadow-sm space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-border-color">
              <Bell className="w-4 h-4 text-primary" />
              <h4 className="text-xs font-bold font-display text-primary-text">
                Post Class Announcement
              </h4>
            </div>

            <form onSubmit={handlePostAnnouncement} className="space-y-3">
              <div>
                <label
                  htmlFor="class-announcement-title-input"
                  className="text-[10px] font-mono text-muted-text block mb-1"
                >
                  ANNOUNCEMENT TITLE
                </label>
                <input
                  id="class-announcement-title-input"
                  type="text"
                  placeholder="e.g. Midterm Exam Schedule & Room Change"
                  value={newAnnTitle}
                  onChange={(e) => setNewAnnTitle(e.target.value)}
                  className="w-full bg-elevated border border-border-color rounded-lg p-2 text-xs text-primary-text focus:outline-none focus:border-primary"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="class-announcement-content-input"
                  className="text-[10px] font-mono text-muted-text block mb-1"
                >
                  CONTENT / DETAILS
                </label>
                <textarea
                  id="class-announcement-content-input"
                  placeholder="Broadcast instructions, exam locations, homework reminders, or syllabus updates..."
                  value={newAnnContent}
                  onChange={(e) => setNewAnnContent(e.target.value)}
                  rows={3}
                  className="w-full bg-elevated border border-border-color rounded-lg p-2 text-xs text-primary-text resize-none focus:outline-none focus:border-primary"
                  required
                />
              </div>

              <div className="flex items-center justify-between flex-wrap gap-2 pt-1 border-t border-border-color/60">
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-1.5 text-xs text-secondary-text cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={newAnnPinned}
                      onChange={(e) => setNewAnnPinned(e.target.checked)}
                      className="rounded border-border-color text-primary focus:ring-primary h-3.5 w-3.5"
                    />
                    <Pin className="w-3 h-3 text-warning" />
                    Pin to top
                  </label>

                  <label className="flex items-center gap-1.5 text-xs text-secondary-text cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={newAnnNotifyStudents}
                      onChange={(e) =>
                        setNewAnnNotifyStudents(e.target.checked)
                      }
                      className="rounded border-border-color text-primary focus:ring-primary h-3.5 w-3.5"
                    />
                    Email students
                  </label>

                  <label className="flex items-center gap-1.5 text-xs text-secondary-text cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={newAnnNotifyParents}
                      onChange={(e) => setNewAnnNotifyParents(e.target.checked)}
                      className="rounded border-border-color text-primary focus:ring-primary h-3.5 w-3.5"
                    />
                    Notify parents
                  </label>
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={isPostingAnn}
                  leftIcon={<Send className="w-3.5 h-3.5" />}
                >
                  Post Notice
                </Button>
              </div>
            </form>
          </div>

          {/* Announcements Feed List */}
          <div className="space-y-2.5">
            {isLoadingAnnouncements ? (
              <div className="text-center py-6 text-xs text-muted-text font-mono">
                Loading announcements...
              </div>
            ) : announcements.length === 0 ? (
              <div className="text-center py-8 text-muted-text text-xs font-mono border border-dashed border-border-color rounded-xl">
                No announcements posted yet. Post a notice to notify enrolled
                students.
              </div>
            ) : (
              announcements.map((ann) => (
                <div
                  key={ann.id}
                  className={`bg-surface border rounded-xl p-4 space-y-2 shadow-sm transition-all ${
                    ann.isPending
                      ? "border-primary/40 bg-primary/5 opacity-90"
                      : ann.isPinned
                        ? "border-warning/40 bg-warning/5"
                        : "border-border-color hover:border-primary/30"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {ann.isPinned && (
                        <Badge variant="warning" size="sm">
                          <Pin className="w-2.5 h-2.5 mr-1 inline" />
                          Pinned
                        </Badge>
                      )}
                      {ann.isPending && (
                        <span className="text-[10px] font-mono font-semibold text-primary bg-primary/10 border border-primary/30 px-2 py-0.5 rounded-full animate-pulse">
                          Publishing...
                        </span>
                      )}
                      <h4 className="text-xs font-bold text-primary-text font-display">
                        {ann.title}
                      </h4>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-muted-text font-mono">
                        {new Date(ann.createdAt).toLocaleDateString()}
                      </span>
                      <button
                        type="button"
                        disabled={ann.isPending}
                        onClick={() =>
                          !ann.isPending && handleDeleteAnnouncement(ann.id)
                        }
                        className={`p-1 rounded transition-colors ${
                          ann.isPending
                            ? "text-muted-text/40 cursor-not-allowed"
                            : "text-muted-text hover:text-danger hover:bg-elevated"
                        }`}
                        title="Delete Announcement"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-secondary-text leading-relaxed whitespace-pre-line bg-elevated/40 rounded-lg p-2.5 border border-border-color/60">
                    {ann.content}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Academic Calendar Tab */}
        <div className={activeSubTab === "calendar" ? "space-y-4" : "hidden"}>
          {activeSubTab === "calendar" && (
            <React.Suspense
              fallback={
                <div className="h-64 flex items-center justify-center">
                  <div className="w-6 h-6 rounded-full border-2 border-primary/20 border-t-primary animate-spin" />
                </div>
              }
            >
              <CalendarView
                materials={classItem.materials}
                attendanceRecords={classItem.attendanceRecords}
                announcements={announcements}
                onSelectMaterial={(m) => setPreviewMaterial(m)}
              />
            </React.Suspense>
          )}
        </div>
      </div>

      {/* Version History Modal Overlay (simulated overlay) */}
      {selectedMaterialHistory && (
        <div className="fixed inset-0 bg-primary-text/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-surface border border-border-color rounded-2xl max-w-md w-full p-6 space-y-4 shadow-sm relative">
            <button
              type="button"
              onClick={() => setSelectedMaterialHistory(null)}
              className="absolute right-4 top-4 hover:bg-elevated p-1.5 rounded-lg text-muted-text hover:text-primary-text transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2.5 pb-2 border-b border-border-color">
              <History className="w-5 h-5 text-primary" />
              <div>
                <h3 className="text-sm font-semibold text-primary-text truncate max-w-xs">
                  {selectedMaterialHistory.name}
                </h3>
                <span className="text-[10px] font-mono text-muted-text">
                  Document Upload Lifecycle
                </span>
              </div>
            </div>

            <div className="space-y-3">
              {selectedMaterialHistory.versionHistory?.length > 0 ? (
                selectedMaterialHistory.versionHistory.map((ver, idx) => (
                  <div
                    key={idx}
                    className="flex gap-3 text-xs bg-elevated rounded-xl p-3 border border-border-color"
                  >
                    <span className="font-mono text-primary font-bold shrink-0">
                      {ver.version}
                    </span>
                    <div className="space-y-0.5">
                      <span className="text-[10px] text-muted-text font-mono block">
                        {ver.date}
                      </span>
                      <p className="text-secondary-text font-medium">
                        {ver.note}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="flex gap-3 text-xs bg-elevated rounded-xl p-3 border border-border-color">
                  <span className="font-mono text-primary font-bold shrink-0">
                    v1.0
                  </span>
                  <div className="space-y-0.5">
                    <span className="text-[10px] text-muted-text font-mono block">
                      {classItem.academicYear} semester release
                    </span>
                    <p className="text-secondary-text">
                      Initial repository indexing completed.
                    </p>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => setIsVersionPromptOpen(true)}
                className="w-full bg-background hover:bg-elevated text-secondary-text hover:text-primary-text font-mono text-[11px] py-1.5 border border-border-color rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer mt-2"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                Commit Version Update Log
              </button>
            </div>
          </div>
        </div>
      )}

      <PromptModal
        isOpen={isVersionPromptOpen}
        title="Update Version"
        message="Enter a note explaining what changed in this version."
        placeholder="e.g. Added chapter 4 summary"
        submitText="Commit Update"
        onSubmit={(note) => {
          if (selectedMaterialHistory) {
            const updatedVer = [
              ...(selectedMaterialHistory.versionHistory || []),
              {
                version: `v1.${selectedMaterialHistory.versionHistory?.length || 1}`,
                date: new Date().toISOString().split("T")[0],
                note,
              },
            ];
            const updatedMats = classItem.materials.map((m) =>
              m.id === selectedMaterialHistory.id
                ? { ...m, versionHistory: updatedVer }
                : m,
            );
            onUpdateClass(classItem.id, { materials: updatedMats });
            setSelectedMaterialHistory({
              ...selectedMaterialHistory,
              versionHistory: updatedVer,
            });
          }
          setIsVersionPromptOpen(false);
        }}
        onCancel={() => setIsVersionPromptOpen(false)}
      />

      {/* Material In-App Preview Modal */}
      {previewMaterial && (
        <React.Suspense fallback={null}>
          <MaterialPreviewModal
            isOpen={!!previewMaterial}
            onClose={() => setPreviewMaterial(null)}
            material={previewMaterial}
            classId={classItem.id}
            onTriggerToast={onTriggerToast}
          />
        </React.Suspense>
      )}

      {/* Visual Rubric Builder Modal */}
      {rubricModalMaterial && (
        <React.Suspense fallback={null}>
          <RubricBuilderModal
            isOpen={!!rubricModalMaterial}
            onClose={() => setRubricModalMaterial(null)}
            material={rubricModalMaterial}
            classId={classItem.id}
            onSaveRubric={handleSaveRubric}
            onTriggerToast={onTriggerToast}
          />
        </React.Suspense>
      )}

      <LoadingOverlay
        isOpen={!!isDownloadingMsg}
        message={isDownloadingMsg || undefined}
      />
    </div>
  );
}
