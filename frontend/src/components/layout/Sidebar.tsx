import React, { useState } from "react";
import { ConfirmModal, PromptModal } from "@/components/shared/CustomDialogs";
import type { ClassModel, Template } from "@/types/main";

const CreateClassModal = React.lazy(
  () => import("@/features/classroom/CreateClassModal"),
);

import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  Copy,
  Edit3,
  FileCheck2,
  FolderArchive,
  FolderSync,
  Layers,
  LogOut,
  Monitor,
  Moon,
  MoreHorizontal,
  PanelLeftClose,
  Plus,
  Search,
  Settings,
  Settings2,
  Sun,
  Trash2,
  UserCircle2,
} from "lucide-react";
import BrandLogo from "@/components/shared/BrandLogo";
import { useAuth } from "@/contexts/AuthContext";

interface SidebarProps {
  classes: ClassModel[];
  activeClassId: string;
  templates: Template[];
  theme: "system" | "light" | "dark";
  onChangeTheme: (mode: "system" | "light" | "dark") => void;
  onSelectClass: (id: string) => void;
  onCreateClass: (
    name: string,
    templateId?: string,
    instituteId?: string,
  ) => void;
  onRenameClass: (id: string, newName: string) => void;
  onDuplicateClass: (id: string) => void;
  onArchiveClass: (id: string) => void;
  onDeleteClass: (id: string) => void;

  onCreateTemplate: (template: Omit<Template, "id">) => void;
  onSaveCurrentAsTemplate: () => void;
  onDeleteTemplate: (id: string) => void;
  onSelectTemplate: (id: string) => void;
  isEditMode: boolean;
  viewMode: "class" | "template";
  activeTemplateId: string | null;

  onOpenAccountModal: (
    type: "profile" | "preferences" | "settings" | "subscription",
  ) => void;
  onTriggerToast: (text: string) => void;
}

export default function Sidebar({
  classes,
  activeClassId,
  templates,
  theme,
  onChangeTheme,
  onSelectClass,
  onCreateClass,
  onRenameClass,
  onDuplicateClass,
  onArchiveClass,
  onDeleteClass,
  onCreateTemplate,
  onSaveCurrentAsTemplate,
  onDeleteTemplate,
  onSelectTemplate,
  isEditMode,
  viewMode,
  activeTemplateId,
  onOpenAccountModal,
  onTriggerToast,
}: SidebarProps) {
  const { user } = useAuth();
  const displayName =
    user?.user_metadata?.full_name ||
    user?.email?.split("@")[0] ||
    "Elena Rostova";
  const displayTitle = user?.user_metadata?.title || "Educator";

  const [isCollapsed, setIsCollapsed] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [sidebarSearch, setSidebarSearch] = useState("");
  const [isCreateClassModalOpen, setIsCreateClassModalOpen] = useState(false);
  const [isTemplatePromptOpen, setIsTemplatePromptOpen] = useState(false);
  const [classToDelete, setClassToDelete] = useState<string | null>(null);

  const [isTemplatesCollapsed, setIsTemplatesCollapsed] = useState(false);
  const [isClassesCollapsed, setIsClassesCollapsed] = useState(false);

  const filteredClasses = classes.filter((ws) => {
    // Check archive state
    const isArchived = Boolean(ws.isArchived ?? (ws as any).archived);
    const matchesArchive = showArchived ? isArchived : !isArchived;
    // Check search term
    if (!sidebarSearch) return matchesArchive;
    return (
      matchesArchive &&
      (ws.name.toLowerCase().includes(sidebarSearch.toLowerCase()) ||
        ws.subject.toLowerCase().includes(sidebarSearch.toLowerCase()))
    );
  });

  const renameCommittedRef = React.useRef(false);

  const handleStartRename = (ws: ClassModel, e: React.MouseEvent) => {
    e.stopPropagation();
    renameCommittedRef.current = false;
    setEditingClassId(ws.id);
    setRenameValue(ws.name);
    setActiveMenuId(null);
  };

  const handleSaveRename = (ws: ClassModel) => {
    if (renameCommittedRef.current) {
      return;
    }
    renameCommittedRef.current = true;
    const trimmed = renameValue.trim();
    if (trimmed && trimmed !== ws.name) {
      onRenameClass(ws.id, trimmed);
    }
    setEditingClassId(null);
  };

  const expandSidebar = () => {
    if (isCollapsed) setIsCollapsed(false);
  };

  const checkEditMode = (callback: () => void) => {
    if (isEditMode) {
      onTriggerToast("Please save your changes first.");
      return;
    }
    callback();
  };

  return (
    <aside
      id="main-sidebar"
      className={`${isCollapsed ? "w-16" : "w-72"} bg-surface border-r border-border-color flex flex-col h-screen select-none shrink-0 transition-all duration-300 relative z-20`}
    >
      {/* Brand Header */}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: clickable only when collapsed */}
      <div
        id="sidebar-brand-header"
        role={isCollapsed ? "button" : undefined}
        tabIndex={isCollapsed ? 0 : undefined}
        className={`p-4 border-b border-border-color flex items-center ${isCollapsed ? "justify-center cursor-pointer hover:bg-elevated/50" : "justify-between"}`}
        onClick={() => isCollapsed && expandSidebar()}
        onKeyDown={(e) => {
          if (
            e.target === e.currentTarget &&
            isCollapsed &&
            (e.key === "Enter" || e.key === " ")
          ) {
            e.preventDefault();
            expandSidebar();
          }
        }}
        title={isCollapsed ? "Expand Sidebar" : ""}
      >
        {isCollapsed ? (
          <div id="sidebar-brand-icon-collapsed">
            <BrandLogo size="sm" showText={false} />
          </div>
        ) : (
          <div className="flex items-center justify-between w-full">
            <BrandLogo
              size="sm"
              subtitle="Educator Workspace"
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent("agy-navigate", { detail: "landing" }),
                )
              }
            />
            <button
              type="button"
              id="sidebar-collapse-button"
              onClick={() => setIsCollapsed(true)}
              className="text-muted-text hover:text-primary-text transition-colors p-1 hover:bg-elevated rounded cursor-pointer"
              title="Collapse Sidebar"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {isCollapsed ? (
        // Collapsed View Content
        <div className="flex-1 flex flex-col items-center py-6 space-y-6 overflow-y-auto">
          <button
            type="button"
            onClick={expandSidebar}
            title="Templates"
            className="p-2.5 hover:bg-elevated rounded-xl text-primary transition-colors cursor-pointer border border-transparent hover:border-border-color"
          >
            <Layers className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={expandSidebar}
            title="Active Classes"
            className="p-2.5 hover:bg-elevated rounded-xl text-secondary transition-colors cursor-pointer border border-transparent hover:border-border-color"
          >
            <BookOpen className="w-5 h-5" />
          </button>
        </div>
      ) : (
        // Expanded View Content
        <>
          {/* Sidebar Search */}
          <div className="px-3.5 pt-3.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-muted-text absolute left-3 top-2.5" />
              <input
                id="sidebar-search-input"
                type="text"
                placeholder="Search classes..."
                value={sidebarSearch}
                onChange={(e) => setSidebarSearch(e.target.value)}
                className="w-full bg-elevated/50 border border-border-color/60 rounded-lg py-1.5 pl-8 pr-3 text-xs text-secondary-text placeholder-muted-text focus:outline-none focus:border-primary/50 transition-colors"
              />
            </div>
          </div>

          {/* Scrollable List Sections */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-6">
            {/* Reusable Templates section */}
            <div>
              {/* biome-ignore lint/a11y/useSemanticElements: contains nested add-template button */}
              <div
                id="sidebar-templates-header"
                role="button"
                tabIndex={0}
                className="flex items-center justify-between text-[11px] font-semibold text-muted-text uppercase tracking-wider mb-2.5 px-1 cursor-pointer select-none group"
                onClick={() => setIsTemplatesCollapsed(!isTemplatesCollapsed)}
                onKeyDown={(e) => {
                  if (
                    e.target === e.currentTarget &&
                    (e.key === "Enter" || e.key === " ")
                  ) {
                    e.preventDefault();
                    setIsTemplatesCollapsed(!isTemplatesCollapsed);
                  }
                }}
                title={
                  isTemplatesCollapsed
                    ? "Expand Templates"
                    : "Collapse Templates"
                }
              >
                <span className="flex items-center gap-1.5 font-display group-hover:text-primary-text transition-colors">
                  {isTemplatesCollapsed ? (
                    <ChevronRight className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                  <Layers className="w-3.5 h-3.5 text-primary" />
                  Teacher Templates
                </span>
                <button
                  type="button"
                  id="sidebar-create-template-button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsTemplatePromptOpen(true);
                  }}
                  title="Create Base Template"
                  className="p-1 hover:bg-elevated rounded text-muted-text hover:text-primary-text transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {!isTemplatesCollapsed && (
                <div className="space-y-1">
                  {templates.map((tpl) => {
                    const isTemplateActive =
                      viewMode === "template" && tpl.id === activeTemplateId;

                    return (
                      // biome-ignore lint/a11y/useSemanticElements: contains nested delete button
                      <div
                        key={tpl.id}
                        id={`sidebar-template-item-${tpl.id}`}
                        role="button"
                        tabIndex={0}
                        onClick={() =>
                          checkEditMode(() => onSelectTemplate(tpl.id))
                        }
                        onKeyDown={(e) => {
                          if (
                            e.target === e.currentTarget &&
                            (e.key === "Enter" || e.key === " ")
                          ) {
                            e.preventDefault();
                            checkEditMode(() => onSelectTemplate(tpl.id));
                          }
                        }}
                        className={`group flex items-center justify-between text-xs px-2.5 py-2 rounded-lg border transition-all cursor-pointer ${
                          isTemplateActive
                            ? "bg-primary/10 border-primary/30 text-primary font-semibold shadow-sm"
                            : "bg-elevated/30 border-transparent hover:border-border-color/30 hover:bg-elevated/60 text-secondary-text hover:text-primary-text"
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <div
                            className={`w-1.5 h-1.5 rounded-full bg-primary/85 ${isTemplateActive ? "shadow-[0_0_8px_rgba(37,99,235,0.8)]" : "shadow-[0_0_8px_rgba(37,99,235,0.4)]"}`}
                          ></div>
                          <span className="truncate py-0.5">{tpl.name}</span>
                        </div>
                        <button
                          type="button"
                          id={`sidebar-delete-template-button-${tpl.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteTemplate(tpl.id);
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1 hover:bg-error/10 text-muted-text hover:text-error rounded transition-all cursor-pointer"
                          title="Delete Template"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    id="sidebar-save-active-as-template-button"
                    onClick={onSaveCurrentAsTemplate}
                    className="w-full text-left text-[11px] font-mono text-primary bg-primary/5 hover:bg-primary/10 border border-dashed border-primary/25 rounded-lg py-2 px-3 mt-2 flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-semibold"
                  >
                    <FolderSync className="w-3.5 h-3.5" />
                    Save Active Class as Template
                  </button>
                </div>
              )}
            </div>

            {/* Active Classes section */}
            <div>
              {/* biome-ignore lint/a11y/useSemanticElements: contains nested archive/add buttons */}
              <div
                id="sidebar-classes-header"
                role="button"
                tabIndex={0}
                className="flex items-center justify-between text-[11px] font-semibold text-muted-text uppercase tracking-wider mb-2.5 px-1 cursor-pointer select-none group"
                onClick={() => setIsClassesCollapsed(!isClassesCollapsed)}
                onKeyDown={(e) => {
                  if (
                    e.target === e.currentTarget &&
                    (e.key === "Enter" || e.key === " ")
                  ) {
                    e.preventDefault();
                    setIsClassesCollapsed(!isClassesCollapsed);
                  }
                }}
                title={
                  isClassesCollapsed ? "Expand Classes" : "Collapse Classes"
                }
              >
                <span className="flex items-center gap-1.5 font-display group-hover:text-primary-text transition-colors">
                  {isClassesCollapsed ? (
                    <ChevronRight className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                  <BookOpen className="w-3.5 h-3.5 text-secondary" />
                  Active Classes {showArchived ? "(Archived)" : ""}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    id="sidebar-toggle-archived-button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowArchived(!showArchived);
                    }}
                    title={
                      showArchived ? "Show Active Class" : "Show Archived Class"
                    }
                    className={`p-1 rounded transition-colors cursor-pointer ${showArchived ? "bg-primary/15 text-primary" : "text-muted-text hover:bg-elevated hover:text-primary-text"}`}
                  >
                    <FolderArchive className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    id="sidebar-create-class-button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsCreateClassModalOpen(true);
                    }}
                    title="Create Class"
                    className="p-1 hover:bg-elevated rounded text-muted-text hover:text-primary-text transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {!isClassesCollapsed && (
                <div className="space-y-1">
                  {filteredClasses.length === 0 ? (
                    <div className="text-[11px] font-mono p-3 text-muted-text text-center bg-elevated/25 rounded-lg border border-dashed border-border-color/60">
                      No classes found
                    </div>
                  ) : (
                    filteredClasses.map((ws) => {
                      const isActive =
                        viewMode === "class" && ws.id === activeClassId;
                      const isEditing = editingClassId === ws.id;

                      return (
                        // biome-ignore lint/a11y/useSemanticElements: contains nested input and menu button
                        <div
                          key={ws.id}
                          id={`sidebar-class-item-${ws.id}`}
                          role="button"
                          tabIndex={0}
                          onClick={() =>
                            !isEditing &&
                            checkEditMode(() => onSelectClass(ws.id))
                          }
                          onKeyDown={(e) => {
                            if (
                              e.target === e.currentTarget &&
                              !isEditing &&
                              (e.key === "Enter" || e.key === " ")
                            ) {
                              e.preventDefault();
                              checkEditMode(() => onSelectClass(ws.id));
                            }
                          }}
                          className={`group relative flex items-center justify-between px-3 py-2.5 rounded-lg border transition-all cursor-pointer ${
                            isActive
                              ? "bg-primary/10 border-primary/30 text-primary font-semibold shadow-sm"
                              : "bg-transparent border-transparent hover:bg-elevated/60 text-secondary-text hover:text-primary-text"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 truncate w-full">
                            <FileCheck2
                              className={`w-4 h-4 shrink-0 ${isActive ? "text-primary" : "text-muted-text"}`}
                            />

                            {isEditing ? (
                              <input
                                type="text"
                                value={renameValue}
                                onChange={(e) => setRenameValue(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    handleSaveRename(ws);
                                  }
                                  if (e.key === "Escape") {
                                    renameCommittedRef.current = true;
                                    setEditingClassId(null);
                                  }
                                }}
                                onBlur={() => handleSaveRename(ws)}
                                autoFocus
                                className="w-full bg-surface border border-primary rounded py-0.5 px-1.5 text-xs text-primary-text focus:outline-none"
                                onClick={(e) => e.stopPropagation()}
                              />
                            ) : (
                              <div className="truncate flex flex-col">
                                <span className="truncate font-medium text-xs tracking-tight">
                                  {ws.name}
                                </span>
                                <span className="truncate text-[10px] text-muted-text font-mono mt-0.5">
                                  {ws.subject || "Not specified"}
                                </span>
                              </div>
                            )}
                          </div>

                          {!isEditing && (
                            // biome-ignore lint/a11y/noStaticElementInteractions: stops click propagation to parent row
                            <div
                              role="presentation"
                              className="relative shrink-0 flex items-center"
                              onClick={(e) => e.stopPropagation()}
                              onKeyDown={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                id={`sidebar-class-menu-button-${ws.id}`}
                                onClick={() =>
                                  setActiveMenuId(
                                    activeMenuId === ws.id ? null : ws.id,
                                  )
                                }
                                className="opacity-0 group-hover:opacity-100 hover:bg-elevated p-1 rounded text-muted-text hover:text-primary-text transition-all cursor-pointer"
                              >
                                <MoreHorizontal className="w-3.5 h-3.5" />
                              </button>

                              {/* Relative Dropdown Context Menu */}
                              {activeMenuId === ws.id && (
                                <div className="absolute right-0 top-6 w-44 bg-surface border border-border-color shadow-2xl rounded-xl p-1 z-40 text-xs text-secondary-text font-medium">
                                  <button
                                    type="button"
                                    onClick={(e) => handleStartRename(ws, e)}
                                    className="w-full text-left px-2.5 py-1.5 hover:bg-elevated rounded-lg flex items-center gap-2 hover:text-primary-text cursor-pointer"
                                  >
                                    <Edit3 className="w-3.5 h-3.5 text-primary" />
                                    Rename Class
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDuplicateClass(ws.id);
                                      setActiveMenuId(null);
                                    }}
                                    className="w-full text-left px-2.5 py-1.5 hover:bg-elevated rounded-lg flex items-center gap-2 hover:text-primary-text cursor-pointer"
                                  >
                                    <Copy className="w-3.5 h-3.5 text-secondary" />
                                    Duplicate Class
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onArchiveClass(ws.id);
                                      setActiveMenuId(null);
                                    }}
                                    className="w-full text-left px-2.5 py-1.5 hover:bg-elevated rounded-lg flex items-center gap-2 hover:text-primary-text cursor-pointer"
                                  >
                                    <FolderArchive className="w-3.5 h-3.5 text-warning" />
                                    {(ws.isArchived ?? (ws as any).archived)
                                      ? "Activate Class"
                                      : "Archive Class"}
                                  </button>
                                  <div className="h-[1px] bg-border-color/40 my-1"></div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setClassToDelete(ws.id);
                                      setActiveMenuId(null);
                                    }}
                                    className="w-full text-left px-2.5 py-1.5 hover:bg-error/10 text-error hover:text-error rounded-lg flex items-center gap-2 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Delete Class
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Account Settings bottom panel */}
      {isCollapsed ? (
        <div className="p-3 border-t border-border-color flex flex-col items-center gap-4 bg-elevated/40">
          <button
            type="button"
            onClick={() => onOpenAccountModal("settings")}
            className="p-2 hover:bg-elevated rounded-xl text-muted-text hover:text-primary-text transition-colors cursor-pointer"
            title="Settings"
          >
            <Settings className="w-5 h-5" />
          </button>
          {/* biome-ignore lint/a11y/useSemanticElements: avatar trigger */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => onOpenAccountModal("profile")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onOpenAccountModal("profile");
              }
            }}
            className="p-0.5 bg-primary/10 border border-primary/20 rounded-full cursor-pointer hover:bg-primary/20 transition-colors"
            title="Profile"
          >
            <UserCircle2 className="w-8 h-8 text-primary" />
          </div>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event("logout"))}
            className="p-2 hover:bg-error/10 rounded-xl text-muted-text hover:text-error transition-colors cursor-pointer"
            title="Log Out"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      ) : (
        <div className="p-3 border-t border-border-color bg-elevated/40">
          {/* Dynamic Theme Option Picker */}
          <div className="mb-3 px-1">
            <div className="flex bg-elevated rounded-lg p-0.5 border border-border-color/45">
              <button
                type="button"
                id="sidebar-theme-light-button"
                onClick={() => onChangeTheme("light")}
                className={`flex-1 py-1 px-1.5 rounded-md text-[10px] font-semibold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                  theme === "light"
                    ? "bg-surface text-primary shadow-sm font-bold"
                    : "text-muted-text hover:text-primary"
                }`}
                title="Light Mode"
              >
                <Sun className="w-3.5 h-3.5" />
                <span>Light</span>
              </button>
              <button
                type="button"
                id="sidebar-theme-dark-button"
                onClick={() => onChangeTheme("dark")}
                className={`flex-1 py-1 px-1.5 rounded-md text-[10px] font-semibold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                  theme === "dark"
                    ? "bg-surface text-primary shadow-sm font-bold"
                    : "text-muted-text hover:text-primary"
                }`}
                title="Dark Mode"
              >
                <Moon className="w-3.5 h-3.5" />
                <span>Dark</span>
              </button>
              <button
                type="button"
                id="sidebar-theme-system-button"
                onClick={() => onChangeTheme("system")}
                className={`flex-1 py-1 px-1.5 rounded-md text-[10px] font-semibold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                  theme === "system"
                    ? "bg-surface text-primary shadow-sm font-bold"
                    : "text-muted-text hover:text-primary"
                }`}
                title="System Default"
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>System</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1 mb-2.5">
            <button
              type="button"
              id="sidebar-settings-button"
              onClick={() => onOpenAccountModal("settings")}
              className="flex items-center justify-center gap-1.5 py-1.5 hover:bg-elevated rounded-lg text-secondary-text hover:text-primary-text text-xs transition-colors font-mono cursor-pointer"
              title="General System Settings"
            >
              <Settings className="w-3.5 h-3.5" />
              Settings
            </button>
            <button
              type="button"
              id="sidebar-preferences-button"
              onClick={() => onOpenAccountModal("preferences")}
              className="flex items-center justify-center gap-1.5 py-1.5 hover:bg-elevated rounded-lg text-secondary-text hover:text-primary-text text-xs transition-colors font-mono cursor-pointer"
              title="Teaching Preferences"
            >
              <Settings2 className="w-3.5 h-3.5 text-secondary" />
              Preferences
            </button>
          </div>

          {/* biome-ignore lint/a11y/useSemanticElements: contains nested PRO and logout buttons */}
          <div
            id="sidebar-user-profile-card"
            role="button"
            tabIndex={0}
            onClick={() => onOpenAccountModal("profile")}
            onKeyDown={(e) => {
              if (
                e.target === e.currentTarget &&
                (e.key === "Enter" || e.key === " ")
              ) {
                e.preventDefault();
                onOpenAccountModal("profile");
              }
            }}
            className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-elevated/60 transition-all cursor-pointer group"
          >
            <div className="p-0.5 bg-primary/10 border border-primary/20 rounded-full">
              <UserCircle2 className="w-8 h-8 text-primary group-hover:text-primary/80 transition-colors" />
            </div>
            <div className="truncate flex-1">
              <h4 className="text-xs font-semibold text-primary-text truncate leading-none">
                {displayName}
              </h4>
              <span className="text-[10px] text-muted-text font-mono truncate block mt-1">
                {displayTitle}
              </span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <button
                type="button"
                id="sidebar-subscription-button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenAccountModal("subscription");
                }}
                className="px-1.5 py-0.5 text-[9px] bg-secondary/10 hover:bg-secondary/20 border border-secondary/35 text-secondary hover:text-secondary font-mono rounded transition-colors font-bold cursor-pointer"
              >
                PRO
              </button>
              <button
                type="button"
                id="sidebar-logout-button"
                onClick={(e) => {
                  e.stopPropagation();
                  window.dispatchEvent(new Event("logout"));
                }}
                className="p-1 hover:bg-error/10 text-muted-text hover:text-error rounded transition-colors cursor-pointer"
                title="Log Out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {isCreateClassModalOpen && (
        <React.Suspense fallback={null}>
          <CreateClassModal
            isOpen={isCreateClassModalOpen}
            onClose={() => setIsCreateClassModalOpen(false)}
            templates={templates}
            onCreateClass={onCreateClass}
            onTriggerToast={onTriggerToast}
          />
        </React.Suspense>
      )}

      <PromptModal
        isOpen={isTemplatePromptOpen}
        title="Create Teacher Template"
        message="Enter a name for your new base template."
        placeholder="e.g. 10th Grade English"
        submitText="Create Template"
        onSubmit={(name) => {
          onCreateTemplate({
            name,
            description: "Custom template created from sidebar.",
            subject: "General",
            teachingStyle: ["Interactive"],
            assessmentPreferences: ["Multiple Choice"],
            instructions: [],
          });
          setIsTemplatePromptOpen(false);
        }}
        onCancel={() => setIsTemplatePromptOpen(false)}
      />

      <ConfirmModal
        isOpen={classToDelete !== null}
        title="Delete Class"
        message="Are you sure you want to delete this class? This action cannot be undone."
        confirmText="Delete"
        isDestructive={true}
        onConfirm={() => {
          if (classToDelete) onDeleteClass(classToDelete);
          setClassToDelete(null);
        }}
        onCancel={() => setClassToDelete(null)}
      />
    </aside>
  );
}
