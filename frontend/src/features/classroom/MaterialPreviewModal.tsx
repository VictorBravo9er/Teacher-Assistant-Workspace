import {
  BookOpen,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Link2,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Badge, Button, Modal, ModalBody, ModalHeader } from "@/components/ui";
import { materialService } from "@/services/materialService";
import type { ContentItem, Material } from "@/types/main";

interface MaterialPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  material: Material;
  classId?: string;
  onTriggerToast?: (msg: string) => void;
}

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export default function MaterialPreviewModal({
  isOpen,
  onClose,
  material,
  classId,
  onTriggerToast,
}: MaterialPreviewModalProps) {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [loadingUrl, setLoadingUrl] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedText, setCopiedText] = useState(false);

  const firstItem: ContentItem | undefined =
    material.content && material.content[0];
  const isUrl = firstItem?.type === "URL" || material.category === "Link";
  const rawPath = firstItem?.path || firstItem?.value || "";
  const safeExternalUrl = isUrl && isSafeHttpUrl(rawPath) ? rawPath : null;

  const isTextSubmission =
    firstItem?.type === "Text" ||
    firstItem?.path?.startsWith("text://") ||
    rawPath.startsWith("text://") ||
    (material.category === "Note" &&
      Boolean(firstItem?.value || firstItem?.description));

  const isGradeLog =
    firstItem?.path?.startsWith("grade://") || rawPath.startsWith("grade://");
  const isStorageFile = Boolean(
    firstItem?.type === "File" &&
      firstItem?.path &&
      !isTextSubmission &&
      !isGradeLog &&
      !firstItem.path.startsWith("http") &&
      !firstItem.path.startsWith("blob:"),
  );

  const textBody =
    firstItem?.value ||
    firstItem?.description ||
    (material as any).description ||
    "";
  const wordCount = textBody.trim() ? textBody.trim().split(/\s+/).length : 0;
  const charCount = textBody.length;

  const displayName = (firstItem?.name || material.name || "").toLowerCase();
  const rawMime = (firstItem?.mime_type || "").toLowerCase();
  const isPdf =
    rawMime === "application/pdf" ||
    rawPath.toLowerCase().endsWith(".pdf") ||
    displayName.endsWith(".pdf");
  const isImage =
    rawMime.startsWith("image/") ||
    /\.(jpg|jpeg|png|webp|svg|gif)$/i.test(rawPath) ||
    /\.(jpg|jpeg|png|webp|svg|gif)$/i.test(displayName);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;

    async function loadUrl() {
      setSignedUrl(null);
      setUrlError(null);

      if (isTextSubmission || isGradeLog) {
        setLoadingUrl(false);
        return;
      }
      if (isUrl) {
        setSignedUrl(safeExternalUrl);
        if (rawPath && !safeExternalUrl) {
          setUrlError("Invalid or unsupported web link.");
        }
        setLoadingUrl(false);
        return;
      }
      if (!isStorageFile) {
        setLoadingUrl(false);
        return;
      }

      setLoadingUrl(true);

      try {
        const url = await materialService.getMaterialDownloadUrl(
          material.id,
          classId,
          firstItem?.path,
          firstItem?.id,
        );
        if (active) setSignedUrl(url);
      } catch (err: any) {
        console.warn("Could not generate signed URL:", err);
        if (active) {
          if (isSafeHttpUrl(rawPath) || rawPath.startsWith("blob:")) {
            setSignedUrl(rawPath);
          } else {
            setUrlError(err?.message || "Could not load file preview.");
          }
        }
      } finally {
        if (active) setLoadingUrl(false);
      }
    }

    loadUrl();
    return () => {
      active = false;
    };
  }, [
    isOpen,
    material,
    classId,
    isUrl,
    safeExternalUrl,
    isTextSubmission,
    isGradeLog,
    isStorageFile,
    rawPath,
    firstItem,
  ]);

  if (!isOpen) return null;

  const openableUrl = isUrl ? safeExternalUrl : signedUrl;

  const handleCopyLink = () => {
    if (openableUrl) {
      navigator.clipboard.writeText(openableUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
      if (onTriggerToast) onTriggerToast("Material link copied to clipboard!");
    }
  };

  const handleDownload = () => {
    if (openableUrl) {
      window.open(openableUrl, "_blank", "noopener,noreferrer");
    }
  };

  const handleCopyText = () => {
    if (textBody) {
      navigator.clipboard.writeText(textBody);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2000);
      if (onTriggerToast)
        onTriggerToast("Submission text copied to clipboard!");
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      id="material-preview-modal"
      size={isFullscreen ? "full" : "xl"}
    >
      <ModalHeader
        title={material.name}
        subtitle={
          <span className="flex items-center gap-2 text-[10px] text-muted-text font-mono mt-0.5">
            <span>
              Size:{" "}
              {material.size ||
                (firstItem?.size_bytes
                  ? `${(firstItem.size_bytes / (1024 * 1024)).toFixed(2)} MB`
                  : "0 MB")}
            </span>
            <span>•</span>
            <span>
              Uploaded:{" "}
              {material.uploadDate
                ? new Date(material.uploadDate).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })
                : "Recently"}
            </span>
            {material.dueAt && (
              <>
                <span>•</span>
                <span className="text-warning font-semibold">
                  Due:{" "}
                  {new Date(material.dueAt).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                  })}
                </span>
              </>
            )}
          </span>
        }
        badge={
          <div className="flex items-center gap-1.5">
            <Badge variant="primary">{material.category}</Badge>
            {material.toBeScored && (
              <Badge variant="success">
                Max {material.maxScore || 100} pts
              </Badge>
            )}
          </div>
        }
        icon={
          isUrl ? (
            <Link2 className="w-5 h-5" />
          ) : (
            <FileText className="w-5 h-5" />
          )
        }
        onClose={onClose}
      >
        {openableUrl && (
          <button
            type="button"
            onClick={handleCopyLink}
            className="p-2 hover:bg-elevated text-muted-text hover:text-primary rounded-xl transition-colors cursor-pointer"
            title="Copy Link"
          >
            {copiedLink ? (
              <Check className="w-4 h-4 text-success" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
          </button>
        )}

        {openableUrl && (
          <button
            type="button"
            onClick={handleDownload}
            className="p-2 hover:bg-elevated text-muted-text hover:text-primary rounded-xl transition-colors cursor-pointer"
            title="Download / Open in New Tab"
          >
            <ExternalLink className="w-4 h-4" />
          </button>
        )}

        <button
          type="button"
          onClick={() => setIsFullscreen(!isFullscreen)}
          className="p-2 hover:bg-elevated text-muted-text hover:text-primary rounded-xl transition-colors cursor-pointer"
          title={isFullscreen ? "Exit Fullscreen" : "Fullscreen Preview"}
        >
          {isFullscreen ? (
            <Minimize2 className="w-4 h-4" />
          ) : (
            <Maximize2 className="w-4 h-4" />
          )}
        </button>
      </ModalHeader>

      {/* Viewer Area */}
      <ModalBody className="p-4 bg-background/50 flex items-center justify-center overflow-hidden">
        {loadingUrl ? (
          <div className="flex flex-col items-center gap-3 text-primary animate-pulse">
            <BookOpen className="w-8 h-8 animate-bounce" />
            <span className="text-xs font-mono font-semibold">
              Generating Secure Signed Preview Stream...
            </span>
          </div>
        ) : isUrl ? (
          <div className="max-w-md w-full bg-surface border border-border-color rounded-3xl p-6 text-center space-y-4 shadow-xl">
            <div className="w-14 h-14 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary mx-auto">
              <Link2 className="w-7 h-7" />
            </div>
            <div>
              <h4 className="text-base font-bold text-primary-text font-display">
                {material.name}
              </h4>
              <p className="text-xs text-muted-text font-mono mt-1 break-all">
                {rawPath || "No web address on file"}
              </p>
            </div>
            {safeExternalUrl ? (
              <a
                href={safeExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary hover:bg-primary/90 text-white rounded-xl text-xs font-semibold shadow-lg transition-all cursor-pointer"
              >
                <ExternalLink className="w-4 h-4" />
                Launch Web Resource
              </a>
            ) : (
              urlError && (
                <p className="text-xs text-red-500 font-medium">{urlError}</p>
              )
            )}
          </div>
        ) : isImage && signedUrl ? (
          <div className="w-full h-full flex items-center justify-center overflow-auto">
            <img
              src={signedUrl}
              alt={material.name}
              className="max-h-full max-w-full object-contain rounded-xl shadow-lg"
            />
          </div>
        ) : isPdf && signedUrl ? (
          <div className="w-full h-full rounded-2xl overflow-hidden border border-border-color shadow-inner bg-surface">
            <object
              data={`${signedUrl}#toolbar=1&navpanes=0`}
              type="application/pdf"
              className="w-full h-full"
            >
              <div className="flex flex-col items-center justify-center h-full space-y-3 p-6 text-center">
                <FileText className="w-10 h-10 text-primary" />
                <p className="text-xs text-primary-text font-medium">
                  PDF Document Loaded. If embedded preview does not render in
                  your browser:
                </p>
                <a
                  href={signedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 bg-primary text-white text-xs font-semibold rounded-xl shadow-md cursor-pointer"
                >
                  Open PDF in Viewer Tab
                </a>
              </div>
            </object>
          </div>
        ) : isTextSubmission ? (
          <div className="max-w-3xl w-full bg-surface border border-border-color rounded-3xl p-6 space-y-4 shadow-xl flex flex-col max-h-full">
            <div className="flex items-center justify-between pb-3 border-b border-border-color flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-primary-text font-display">
                    {material.name}
                  </h4>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[10px] text-muted-text font-mono">
                      Text Response / Written Submission
                    </span>
                    <span className="text-[10px] text-muted-text">•</span>
                    <Badge variant="neutral">{wordCount} words</Badge>
                    <Badge variant="neutral">{charCount} characters</Badge>
                  </div>
                </div>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleCopyText}
                leftIcon={
                  copiedText ? (
                    <Check className="w-3.5 h-3.5 text-success" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )
                }
              >
                {copiedText ? "Copied" : "Copy Text"}
              </Button>
            </div>

            <div className="bg-elevated/60 p-5 rounded-2xl border border-border-color font-mono text-xs leading-relaxed whitespace-pre-wrap select-text overflow-y-auto max-h-[60vh] text-primary-text">
              {textBody || "No text content recorded for this submission."}
            </div>
          </div>
        ) : (
          <div className="max-w-2xl w-full bg-surface border border-border-color rounded-3xl p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-3 pb-3 border-b border-border-color">
              <FileText className="w-6 h-6 text-primary" />
              <div>
                <h4 className="text-sm font-bold text-primary-text font-display">
                  {material.name}
                </h4>
                <span className="text-[10px] text-muted-text font-mono">
                  Class Document & Reference Material
                </span>
              </div>
            </div>

            <div className="space-y-2 text-xs text-secondary-text leading-relaxed bg-elevated/50 p-4 rounded-2xl border border-border-color font-mono">
              <p>
                <strong>Category:</strong> {material.category}
              </p>
              <p>
                <strong>Storage Path:</strong>{" "}
                {rawPath || "Uploaded directly to class cohort"}
              </p>
              <p>
                <strong>Tags:</strong>{" "}
                {(material.tags || []).join(", ") || "General"}
              </p>
              {material.rubricCriteria &&
                material.rubricCriteria.length > 0 && (
                  <p>
                    <strong>Grading Criteria:</strong>{" "}
                    {material.rubricCriteria.length} evaluation criteria
                    attached
                  </p>
                )}
            </div>

            {urlError && (
              <p className="text-xs text-red-500 font-medium">{urlError}</p>
            )}

            {signedUrl && (
              <div className="flex justify-end">
                <Button
                  onClick={handleDownload}
                  leftIcon={<Download className="w-4 h-4" />}
                >
                  Download File
                </Button>
              </div>
            )}
          </div>
        )}
      </ModalBody>
    </Modal>
  );
}
