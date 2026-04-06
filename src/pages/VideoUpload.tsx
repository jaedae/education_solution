import { useState, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Upload, FileVideo, X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { transcribeUpload } from "@/lib/api";

const VideoUpload = () => {
  const navigate = useNavigate();
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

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
    try {
      const result = await transcribeUpload(file);
      const payload = {
        segments: result.segments,
        transcript: result.transcript,
        title: file.name.replace(/\.[^/.]+$/, "") || result.originalName,
      };
      sessionStorage.setItem(`transcript:${result.videoId}`, JSON.stringify(payload));
      toast.success("스크립트 추출이 완료되었습니다.");
      navigate(`/transcript/${result.videoId}`, { state: payload });
    } catch (err) {
      const message = err instanceof Error ? err.message : "업로드 중 오류가 발생했습니다.";
      toast.error(message);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="container max-w-2xl py-8">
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
