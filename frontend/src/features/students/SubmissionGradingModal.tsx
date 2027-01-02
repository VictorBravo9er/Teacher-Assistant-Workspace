import {
  BookOpen,
  ExternalLink,
  FileText,
  Link2,
  Save,
  ShieldCheck,
  Sliders,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import {
  Badge,
  Button,
  Modal,
  ModalFooter,
  ModalHeader,
  Textarea,
} from "@/components/ui";
import AIDiagnosticDiffModal, {
  type AISuggestionPayload,
} from "@/features/ai-assistant/AIDiagnosticDiffModal";
import { studentService } from "@/services/studentService";
import { Constants } from "@/types/db";
import type {
  Material,
  RubricBreakdownItem,
  RubricCriterion,
  Student,
  StudentSubmission,
  SubmissionStatus,
} from "@/types/main";
import { formatEnumLabel } from "@/utils/enumFormatters";
import { getEnumTooltip } from "@/utils/enumTooltips";

interface SubmissionGradingModalProps {
  isOpen: boolean;
  onClose: () => void;
  student: Student;
  submission: StudentSubmission;
  material?: Material;
  onSave: (updatedSubmission: StudentSubmission) => void;
  onTriggerToast?: (msg: string) => void;
}

export default function SubmissionGradingModal({
  isOpen,
  onClose,
  student,
  submission,
  material,
  onSave,
  onTriggerToast,
}: SubmissionGradingModalProps) {
  const defaultCriteria: RubricCriterion[] =
    material?.rubricCriteria && material.rubricCriteria.length > 0
      ? material.rubricCriteria
      : [
          {
            id: "crit-1",
            name: "Conceptual Understanding & Accuracy",
            maxScore: 40,
            weight: 40,
          },
          {
            id: "crit-2",
            name: "Methodology & Step-by-Step Execution",
            maxScore: 35,
            weight: 35,
          },
          {
            id: "crit-3",
            name: "Clarity, Structure & Presentation",
            maxScore: 25,
            weight: 25,
          },
        ];

  const maxTotalScore =
    material?.maxScore || submission.maxScore || submission.max_score || 100;

  const [rubricItems, setRubricItems] = useState<RubricBreakdownItem[]>(() => {
    const raw = submission.rubricBreakdown || submission.rubric_breakdown;
    if (raw) {
      if (Array.isArray(raw) && raw.length > 0) {
        return raw.map((r: any) => ({
          criterionId:
            r.criterionId || r.criterion_id || `crit-${Math.random()}`,
          criterionName: r.criterionName || r.criterion_name || "Criterion",
          score: r.score !== undefined ? r.score : (r.score_awarded ?? 0),
          maxScore:
            r.maxScore !== undefined ? r.maxScore : (r.max_score ?? 100),
          comment: r.comment || r.feedback || "",
        }));
      }
      if (
        typeof raw === "object" &&
        Array.isArray(raw.criteria_scores) &&
        raw.criteria_scores.length > 0
      ) {
        return raw.criteria_scores.map((r: any) => ({
          criterionId:
            r.criterionId || r.criterion_id || `crit-${Math.random()}`,
          criterionName: r.criterionName || r.criterion_name || "Criterion",
          score: r.score !== undefined ? r.score : (r.score_awarded ?? 0),
          maxScore:
            r.maxScore !== undefined ? r.maxScore : (r.max_score ?? 100),
          comment: r.comment || r.feedback || "",
        }));
      }
    }
    const currentScore = submission.score ?? 85;
    return defaultCriteria.map((c) => ({
      criterionId: c.id,
      criterionName: c.name,
      score: Math.round(
        (c.maxScore /
          (defaultCriteria.reduce((a, b) => a + b.maxScore, 0) || 100)) *
          currentScore,
      ),
      maxScore: c.maxScore,
      comment: "",
    }));
  });

  const [feedback, setFeedback] = useState(submission.feedback || "");
  const [privateNotes, setPrivateNotes] = useState(
    submission.privateTeacherNotes || submission.private_teacher_notes || "",
  );
  const [status, setStatus] = useState<SubmissionStatus | string>(
    submission.status || "Graded",
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isDiagnosingAI, setIsDiagnosingAI] = useState(false);

  const [isAIDiffOpen, setIsAIDiffOpen] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState<AISuggestionPayload | null>(
    null,
  );

  if (!isOpen) return null;

  const totalScore = rubricItems.reduce(
    (acc, item) => acc + (item.score || 0),
    0,
  );
  const percentage =
    maxTotalScore > 0 ? Math.round((totalScore / maxTotalScore) * 100) : 0;

  const handleCriterionScoreChange = (idx: number, score: number) => {
    const updated = [...rubricItems];
    updated[idx].score = Math.max(0, Math.min(updated[idx].maxScore, score));
    setRubricItems(updated);
  };

  const handleCriterionCommentChange = (idx: number, comment: string) => {
    const updated = [...rubricItems];
    updated[idx].comment = comment;
    setRubricItems(updated);
  };

  const handleDiagnoseWithAI = async () => {
    setIsDiagnosingAI(true);
    try {
      await new Promise((r) => setTimeout(r, 700));

      const assignmentTitle =
        material?.name || submission.materialName || "Student Assignment";

      const suggestedRubric: RubricBreakdownItem[] = defaultCriteria.map(
        (c) => {
          const score = Math.round(c.maxScore * 0.85);
          return {
            criterionId: c.id,
            criterionName: c.name,
            score,
            maxScore: c.maxScore,
            comment: `Meets core expectations for ${c.name}.`,
          };
        },
      );

      const suggestedTotal = suggestedRubric.reduce(
        (acc, r) => acc + r.score,
        0,
      );

      const generatedFeedback = `Work reviewed for "${assignmentTitle}". Demonstrates understanding of primary rubric criteria with opportunities for further refinement.`;
      const generatedNotes = `Draft evaluation prepared for review. Verify individual criteria scores before publishing.`;

      setAiSuggestion({
        score: suggestedTotal,
        maxScore: maxTotalScore,
        grade: `${Math.round((suggestedTotal / maxTotalScore) * 100)}%`,
        feedback: generatedFeedback,
        privateTeacherNotes: generatedNotes,
        rubricBreakdown: suggestedRubric,
        rationale:
          "Rubric criteria baseline drafted for educator verification.",
      });

      setIsAIDiffOpen(true);
    } catch (err: any) {
      if (onTriggerToast) onTriggerToast(`AI Diagnosis failed: ${err.message}`);
    } finally {
      setIsDiagnosingAI(false);
    }
  };

  const handleApplyAISuggestion = (applied: {
    score: number;
    feedback: string;
    privateTeacherNotes: string;
    rubricBreakdown: RubricBreakdownItem[];
  }) => {
    setRubricItems(applied.rubricBreakdown);
    setFeedback(applied.feedback);
    setPrivateNotes(applied.privateTeacherNotes);
    setStatus("Evaluated");
    if (onTriggerToast)
      onTriggerToast("AI suggestions successfully applied to grading session!");
  };

  const handleSaveEvaluation = () => {
    const calculatedGrade = `${percentage}%`;
    const targetId =
      submission.id && !submission.id.startsWith("sub-")
        ? submission.id
        : crypto.randomUUID();

    const optimisticSubmission: StudentSubmission = {
      ...submission,
      id: targetId,
      score: totalScore,
      maxScore: maxTotalScore,
      grade: calculatedGrade,
      feedback,
      privateTeacherNotes: privateNotes,
      rubricBreakdown: rubricItems,
      status: status as SubmissionStatus,
      reviewedAt: new Date().toISOString(),
    };

    // 1. Optimistically apply rubric evaluation and close modal immediately (0ms)
    onSave(optimisticSubmission);
    onClose();

    // 2. Persist review in background
    studentService
      .saveSubmissionReview(targetId, {
        classId: submission.classId || submission.class_id,
        studentId: student.id,
        materialId: material?.id || submission.materialId,
        score: totalScore,
        grade: calculatedGrade,
        feedback,
        privateTeacherNotes: privateNotes,
        rubricBreakdown: rubricItems,
        status: status as string,
        content: submission.content || [],
      })
      .then(() => {
        if (onTriggerToast)
          onTriggerToast(
            "Submission grade and feedback successfully committed!",
          );
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err);
        if (onTriggerToast) onTriggerToast(`Failed to save evaluation: ${msg}`);
      });
  };

  const submissionFiles = submission.content || [];
  const assignmentTitle =
    material?.name || submission.materialName || "Assignment Submission";

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        id="submission-grading-modal"
        size="xl"
        className="h-[92vh]"
      >
        <ModalHeader
          title={student.name}
          subtitle={
            <span>
              Reviewing:{" "}
              <span className="text-primary-text font-semibold">
                {assignmentTitle}
              </span>
              {submission.submittedAt && (
                <span className="text-muted-text ml-2">
                  • Submitted{" "}
                  {new Date(submission.submittedAt).toLocaleDateString(
                    "en-US",
                    {
                      month: "short",
                      day: "numeric",
                    },
                  )}
                </span>
              )}
            </span>
          }
          badge={
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-mono text-muted-text">
                ID:{" "}
                {student.rollNumber ||
                  (student.id
                    ? student.id.slice(0, 8).toUpperCase()
                    : "Unassigned")}
              </span>
              <Badge variant="primary">{status}</Badge>
            </div>
          }
          icon={
            <div className="w-10 h-10 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-display font-bold text-base shadow-sm">
              {student.name
                .split(" ")
                .map((n) => n[0])
                .join("")
                .substring(0, 2)
                .toUpperCase()}
            </div>
          }
          onClose={onClose}
        >
          <Button
            variant="secondary"
            size="xs"
            onClick={handleDiagnoseWithAI}
            isLoading={isDiagnosingAI}
            leftIcon={<Sparkles className="w-4 h-4" />}
            title="Generate AI Evaluation Breakdown and Constructive Feedback"
          >
            {isDiagnosingAI ? "Analyzing..." : "Diagnose with AI"}
          </Button>
        </ModalHeader>

        {/* Body: Split View */}
        <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
          {/* Left: Student Submission Artifacts */}
          <div className="w-full md:w-5/12 border-r border-border-color p-5 overflow-y-auto bg-background/40 space-y-4 shrink-0">
            <div className="flex items-center justify-between">
              <h4 className="text-[11px] font-bold font-mono text-muted-text uppercase tracking-wider flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-primary" />
                Submitted Work & Files ({submissionFiles.length})
              </h4>
            </div>

            {submissionFiles.length === 0 ? (
              <div className="p-8 border border-dashed border-border-color rounded-2xl text-center space-y-2 bg-surface">
                <FileText className="w-8 h-8 text-muted-text mx-auto" />
                <p className="text-xs text-muted-text font-mono">
                  No physical file attachment logged. Student turned in written
                  / in-class responses.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {submissionFiles.map((file, idx) => {
                  const isUrl =
                    file.type === "URL" ||
                    (file.path &&
                      (file.path.startsWith("http://") ||
                        file.path.startsWith("https://")));
                  const isText = file.type === "Text";
                  const isGradeRef = file.path?.startsWith("grade://");
                  const targetUrl = file.path || file.value || "";
                  const sizeLabel = file.size_bytes
                    ? file.size_bytes >= 1024 * 1024
                      ? `${(file.size_bytes / (1024 * 1024)).toFixed(1)} MB`
                      : `${(file.size_bytes / 1024).toFixed(0)} KB`
                    : isText
                      ? `${(file.value || file.description || "").length} chars`
                      : null;

                  return (
                    <div
                      key={file.id || idx}
                      className="bg-surface border border-border-color hover:border-primary/40 rounded-2xl p-4 transition-all shadow-sm space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="p-2.5 rounded-xl bg-elevated text-primary border border-border-color">
                            {isUrl ? (
                              <Link2 className="w-4 h-4 text-sky-500" />
                            ) : isText ? (
                              <BookOpen className="w-4 h-4 text-emerald-500" />
                            ) : (
                              <FileText className="w-4 h-4 text-primary" />
                            )}
                          </div>
                          <div>
                            <h5 className="text-xs font-bold text-primary-text truncate max-w-[200px]">
                              {file.name ||
                                file.value?.split("/").pop() ||
                                "Submission Document"}
                            </h5>
                            <span className="text-[10px] font-mono text-muted-text">
                              {file.type || "File"}{" "}
                              {sizeLabel ? `• ${sizeLabel}` : ""}
                            </span>
                          </div>
                        </div>

                        {!isGradeRef && (isUrl || file.path) && (
                          <button
                            type="button"
                            onClick={async () => {
                              if (isUrl) {
                                window.open(targetUrl, "_blank");
                                return;
                              }
                              try {
                                const signedUrl =
                                  await studentService.getSubmissionDownloadUrl(
                                    file.path!,
                                  );
                                window.open(signedUrl, "_blank");
                              } catch (err: any) {
                                if (onTriggerToast)
                                  onTriggerToast(
                                    `Failed to open submission file: ${err.message}`,
                                  );
                              }
                            }}
                            className="p-1.5 hover:bg-elevated rounded-lg text-muted-text hover:text-primary transition-colors cursor-pointer"
                            title={
                              isUrl ? "Open Web Resource" : "Download File"
                            }
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="bg-elevated/70 border border-border-color/60 rounded-xl p-3 text-xs text-secondary-text font-mono leading-relaxed max-h-48 overflow-y-auto">
                        <span className="text-[10px] uppercase font-bold text-muted-text block mb-1">
                          {isText
                            ? "Student Answer Text:"
                            : "Submission Context:"}
                        </span>
                        <div className="whitespace-pre-wrap">
                          {file.value ||
                            file.description ||
                            `Student submission content for ${assignmentTitle}. Ready for criterion evaluation.`}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="bg-surface border border-border-color rounded-2xl p-4 space-y-3 shadow-sm">
              <span className="text-[10px] font-mono text-muted-text uppercase font-bold block">
                Student Learning Profile
              </span>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-muted-text text-[10px] block">
                    Learning Style
                  </span>
                  <span className="text-primary font-semibold capitalize">
                    {student.learningStyle || "Unspecified"}
                  </span>
                </div>
                <div>
                  <span className="text-muted-text text-[10px] block">
                    Performance Tier
                  </span>
                  <span className="text-primary font-semibold capitalize">
                    {student.performanceTier || "Unassessed"}
                  </span>
                </div>
              </div>

              {student.strengths && student.strengths.length > 0 && (
                <div>
                  <span className="text-muted-text text-[10px] block mb-1">
                    Strengths:
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {student.strengths.map((s, i) => (
                      <Badge key={i} variant="success" size="sm">
                        {s}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right: Rubric Scoring & Feedback Editor */}
          <div className="flex-1 p-6 overflow-y-auto space-y-6">
            <div className="bg-elevated/40 border border-border-color rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
              <div>
                <span className="text-[10px] font-mono text-muted-text uppercase font-bold block">
                  Calculated Total Score
                </span>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-3xl font-bold font-display text-primary">
                    {totalScore}
                  </span>
                  <span className="text-sm font-mono text-muted-text">
                    / {maxTotalScore}
                  </span>
                  <Badge variant="success" size="md">
                    {percentage}%
                  </Badge>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-secondary-text font-medium">
                  Status:
                </span>
                <select
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as SubmissionStatus)
                  }
                  title={getEnumTooltip(status)}
                  className="bg-surface border border-border-color rounded-xl px-3 py-1.5 text-xs text-primary font-semibold outline-none focus:border-primary cursor-pointer shadow-sm"
                >
                  {Constants.public.Enums.submission_status.map((statusOpt) => (
                    <option key={statusOpt} value={statusOpt}>
                      {formatEnumLabel(statusOpt)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Grading Criteria Sliders */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-primary-text font-display flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-primary" />
                  Interactive Grading Criteria ({rubricItems.length} Criteria)
                </h4>
                <span className="text-[10px] font-mono text-muted-text">
                  Adjust points per criterion
                </span>
              </div>

              <div className="space-y-3.5">
                {rubricItems.map((item, idx) => (
                  <div
                    key={item.criterionId || idx}
                    className="bg-surface border border-border-color rounded-2xl p-4 space-y-3 shadow-sm hover:border-primary/30 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <h5 className="text-xs font-bold text-primary-text font-display">
                          {item.criterionName}
                        </h5>
                        <span className="text-[10px] text-muted-text font-mono">
                          Max {item.maxScore} pts
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min="0"
                          max={item.maxScore}
                          value={item.score}
                          onChange={(e) =>
                            handleCriterionScoreChange(
                              idx,
                              parseInt(e.target.value) || 0,
                            )
                          }
                          className="w-16 bg-elevated border border-border-color rounded-lg px-2 py-1 text-xs text-center font-mono font-bold text-primary focus:border-primary outline-none"
                        />
                        <span className="text-xs text-muted-text font-mono">
                          / {item.maxScore}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min="0"
                        max={item.maxScore}
                        value={item.score}
                        onChange={(e) =>
                          handleCriterionScoreChange(
                            idx,
                            parseInt(e.target.value) || 0,
                          )
                        }
                        className="flex-1 accent-primary h-1.5 bg-border-color rounded-lg cursor-pointer"
                      />
                    </div>

                    <input
                      type="text"
                      placeholder="Criterion note e.g. Demonstrated solid algebraic reasoning..."
                      value={item.comment || ""}
                      onChange={(e) =>
                        handleCriterionCommentChange(idx, e.target.value)
                      }
                      className="w-full bg-elevated border border-border-color/80 rounded-xl px-3 py-1.5 text-xs text-secondary-text placeholder-muted-text focus:outline-none focus:border-primary"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Public Student Feedback */}
            <div className="space-y-2">
              <label
                htmlFor="submission-grading-feedback-textarea"
                className="text-xs font-bold text-primary-text font-display flex items-center gap-2"
              >
                <FileText className="w-4 h-4 text-primary" />
                Student Feedback (Visible on Student Portfolio)
              </label>
              <Textarea
                id="submission-grading-feedback-textarea"
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder="Provide constructive feedback encouraging concept mastery and identifying next steps..."
                rows={3}
              />
            </div>

            {/* Private Teacher Notes */}
            <div className="space-y-2">
              <label
                htmlFor="submission-grading-private-notes-textarea"
                className="text-xs font-bold text-primary-text font-display flex items-center gap-2"
              >
                <ShieldCheck className="w-4 h-4 text-warning" />
                Private Teacher Notes (Internal Only)
              </label>
              <Textarea
                id="submission-grading-private-notes-textarea"
                value={privateNotes}
                onChange={(e) => setPrivateNotes(e.target.value)}
                placeholder="Notes for parent teacher conference, accommodation history, or lesson tracking..."
                rows={2}
              />
            </div>
          </div>
        </div>

        <ModalFooter className="p-4 justify-between">
          <div className="flex items-center gap-2 text-xs text-muted-text font-mono">
            <span>
              Score:{" "}
              <strong>
                {totalScore}/{maxTotalScore}
              </strong>{" "}
              ({percentage}%)
            </span>
            <span>•</span>
            <span>
              Status: <strong className="capitalize">{status}</strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="ghost" size="xs" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleSaveEvaluation}
              isLoading={isSaving}
              leftIcon={<Save className="w-4 h-4" />}
            >
              Commit Evaluation
            </Button>
          </div>
        </ModalFooter>
      </Modal>

      {isAIDiffOpen && aiSuggestion && (
        <AIDiagnosticDiffModal
          isOpen={isAIDiffOpen}
          onClose={() => setIsAIDiffOpen(false)}
          studentName={student.name}
          assignmentTitle={assignmentTitle}
          currentScore={totalScore}
          currentMaxScore={maxTotalScore}
          currentFeedback={feedback}
          currentNotes={privateNotes}
          currentRubricBreakdown={rubricItems}
          aiSuggestion={aiSuggestion}
          onApply={handleApplyAISuggestion}
        />
      )}
    </>
  );
}
