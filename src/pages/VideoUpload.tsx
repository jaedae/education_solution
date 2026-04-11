import { useState, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Upload, FileVideo, X, Loader2, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { transcribeUpload, type TranscribeProgressStage } from "@/lib/api";
import { notifyLibraryUploadsChanged, saveUploadedVideo } from "@/lib/uploadedVideoStore";

const PROGRESS_STEPS: { stage: TranscribeProgressStage; label: string }[] = [
  { stage: "upload", label: "서버로 전송 중" },
  { stage: "audio_extract", label: "오디오 추출 중" },
  { stage: "script_extract", label: "스크립트 추출 중" },
  { stage: "done", label: "완료" },
];

const PROGRESS_VALUES: Record<TranscribeProgressStage, number> = {
  upload: 20,
  audio_extract: 45,
  script_extract: 75,
  done: 100,
};

function stepOrder(stage: TranscribeProgressStage): number {
  const i = PROGRESS_STEPS.findIndex((s) => s.stage === stage);
  return i < 0 ? 0 : i;
}

const VideoUpload = () => {
  const navigate = useNavigate();
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [progressStage, setProgressStage] = useState<TranscribeProgressStage>("upload");

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files[0];
    if (dropped && (dropped.type === "video/mp4" || dropped.type === "video/webm")) {
      setFile(dropped);
    }
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) setFile(e.target.files[0]);
  };

  const handleUpload = async () => {
    if (!file || isUploading) return;

    setIsUploading(true);
    setProgressStage("upload");
    console.log("[업로드 페이지] 처리 시작", file.name, `${(file.size / 1024 / 1024).toFixed(2)}MB`);
    try {
      const result = await transcribeUpload(file, {
        onStage: (stage) => {
          setProgressStage(stage);
        },
      });
      console.log("[업로드 페이지] 스크립트 수신 완료 videoId=", result.videoId);
      const transcriptPayload = {
        segments: result.segments,
        transcript: result.transcript,
        title: file.name.replace(/\.[^/.]+$/, "") || result.originalName,
      };
      try {
        await saveUploadedVideo({
          videoId: result.videoId,
          blob: file,
          mimeType: file.type || "video/mp4",
          title: transcriptPayload.title,
          transcriptPayload,
        });
      } catch (persistErr) {
        console.error("[업로드 페이지] IndexedDB 저장 실패 (재생 불가할 수 있음)", persistErr);
        toast.warning("이 브라우저에서 영상 파일을 저장하지 못했습니다. 스크립트 화면에서 재생이 안 될 수 있습니다.");
      }
      const videoPreviewUrl = URL.createObjectURL(file);
      sessionStorage.setItem(`transcript:${result.videoId}`, JSON.stringify(transcriptPayload));
      /** 메인 목록이 같은 탭에 마운트된 경우 즉시 갱신 + 홈 복귀 시와 동일한 이벤트 흐름 */
      notifyLibraryUploadsChanged();
      toast.success("스크립트 추출이 완료되었습니다.");
      navigate(`/transcript/${result.videoId}`, { state: { ...transcriptPayload, videoPreviewUrl } });
    } catch (err) {
      console.error("[업로드 페이지] 실패", err);
      const message = err instanceof Error ? err.message : "업로드 중 오류가 발생했습니다.";
      toast.error(message);
    } finally {
      setIsUploading(false);
      setProgressStage("upload");
      console.log("[업로드 페이지] isUploading 해제");
    }
  };

  const currentOrder = stepOrder(progressStage);

  return (
    <div className="container max-w-2xl py-8">
      <Dialog open={isUploading}>
        <DialogContent
          className={cn("[&>button]:hidden sm:max-w-md")}
          onPointerDownOutside={(e) => isUploading && e.preventDefault()}
          onEscapeKeyDown={(e) => isUploading && e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>스크립트 추출 진행 중</DialogTitle>
            <DialogDescription>
              창을 닫지 마세요. 서버에서 오디오와 텍스트를 처리합니다.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <Progress value={PROGRESS_VALUES[progressStage]} className="h-2" />
            <ol className="space-y-3">
              {PROGRESS_STEPS.map(({ stage, label }, index) => {
                const done = index < currentOrder || (stage === "done" && progressStage === "done");
                const active = index === currentOrder && !(stage === "done" && progressStage === "done");
                return (
                  <li key={stage} className="flex items-center gap-3 text-sm">
                    <span
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border",
                        done && "border-primary bg-primary text-primary-foreground",
                        active && "border-accent text-accent",
                        !done && !active && "border-muted text-muted-foreground",
                      )}
                    >
                      {done ? (
                        <Check className="h-4 w-4" />
                      ) : active ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <span className="text-xs tabular-nums">{index + 1}</span>
                      )}
                    </span>
                    <span
                      className={cn(
                        "font-medium",
                        active && "text-foreground",
                        done && "text-foreground",
                        !done && !active && "text-muted-foreground",
                      )}
                    >
                      {label}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        </DialogContent>
      </Dialog>

      <Link to="/" className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
        <ArrowLeft className="h-4 w-4" />
        돌아가기
      </Link>

      <h1 className="mb-8 text-3xl font-bold tracking-tight text-foreground">영상 업로드</h1>

      {/* Drop Zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`relative flex min-h-[280px] flex-col items-center justify-center rounded-2xl border-2 border-dashed transition-colors ${
          isDragging ? "border-accent bg-accent/5" : "border-border bg-muted/30"
        }`}
      >
        {file ? (
          <div className="flex flex-col items-center gap-3 px-6 text-center">
            <FileVideo className="h-12 w-12 text-accent" />
            <p className="font-medium text-foreground">{file.name}</p>
            <p className="text-sm text-muted-foreground">
              {(file.size / 1024 / 1024).toFixed(1)} MB
            </p>
            <Button variant="ghost" size="sm" onClick={() => setFile(null)} className="gap-1.5" disabled={isUploading}>
              <X className="h-3.5 w-3.5" />
              제거
            </Button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4 px-6 text-center">
            <Upload className="h-10 w-10 text-muted-foreground" />
            <p className="text-lg font-medium text-foreground">파일을 끌어다 놓거나</p>
            <label>
              <input
                type="file"
                accept="video/mp4,video/webm"
                className="hidden"
                onChange={handleFileSelect}
                disabled={isUploading}
              />
              <Button variant="secondary" asChild disabled={isUploading}>
                <span className="cursor-pointer">파일 선택</span>
              </Button>
            </label>
          </div>
        )}
      </div>

      <ul className="mt-4 space-y-1 text-sm text-muted-foreground">
        <li>• 지원 형식: mp4, webm</li>
        <li>• 최대 용량: 500MB</li>
        <li>• 서버에서 음성을 추출한 뒤 Google Cloud STT로 텍스트화합니다</li>
      </ul>

      <div className="mt-8 flex justify-end">
        <Button onClick={() => void handleUpload()} disabled={!file || isUploading} size="lg" className="min-w-[140px] gap-2">
          {isUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {isUploading ? "처리 중…" : "업로드 시작"}
        </Button>
      </div>
    </div>
  );
};

export default VideoUpload;
