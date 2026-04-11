import { useCallback, useRef, useState, type MouseEvent, type SyntheticEvent } from "react";
import { Link } from "react-router-dom";
import { FileText, Brain, Play, MoreVertical, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Video } from "@/lib/mockData";

interface VideoLibraryCardProps {
  video: Video;
  /** 미리보기·재생용 절대/상대 URL (없으면 플레이스홀더만 표시) */
  playbackSrc?: string;
  /** 내 업로드만 — 카드 상단 ⋮에서 삭제 */
  onLocalDelete?: () => void;
}

/**
 * 메인 라이브러리 카드: 영상 첫 프레임(메타데이터) 썸네일 + 플레이 시 컨트롤 표시
 */
export function VideoLibraryCard({ video, playbackSrc, onLocalDelete }: VideoLibraryCardProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [showControls, setShowControls] = useState(false);

  const seekToPreviewFrame = useCallback(() => {
    const el = videoRef.current;
    if (!el || showControls) return;
    try {
      if (el.readyState >= 1 && el.duration > 0 && !Number.isNaN(el.duration)) {
        el.currentTime = Math.min(0.05, el.duration * 0.01);
      }
    } catch {
      /* seek 실패 시 첫 프레임 그대로 */
    }
  }, [showControls]);

  const handleLoadedMetadata = useCallback(
    (_e: SyntheticEvent<HTMLVideoElement>) => {
      seekToPreviewFrame();
    },
    [seekToPreviewFrame],
  );

  const handlePlayClick = useCallback(
    async (e: MouseEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      const el = videoRef.current;
      if (!el || !playbackSrc) return;
      setShowControls(true);
      try {
        el.muted = false;
        el.currentTime = 0;
        await el.play();
      } catch {
        try {
          el.muted = true;
          await el.play();
        } catch {
          /* 재생 불가 — 조용히 무시 */
        }
      }
    },
    [playbackSrc],
  );

  return (
    <div className="group overflow-hidden rounded-xl border bg-card shadow-sm transition-all hover:shadow-md">
      <div className="relative aspect-video bg-muted">
        {onLocalDelete ? (
          <div className="absolute right-1.5 top-1.5 z-20">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  className="h-8 w-8 shrink-0 bg-background/90 shadow-sm backdrop-blur-sm hover:bg-background"
                  aria-label="영상 메뉴"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                >
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={(e) => {
                    e.preventDefault();
                    onLocalDelete();
                  }}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  삭제
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ) : null}
        {playbackSrc ? (
          <>
            <video
              ref={videoRef}
              src={playbackSrc}
              className="h-full w-full object-cover"
              muted={!showControls}
              playsInline
              preload="metadata"
              controls={showControls}
              onLoadedMetadata={handleLoadedMetadata}
              onError={() => {
                /* 로드 실패 시 빈 화면 대신 배경색만 */
              }}
            />
            {!showControls && (
              <button
                type="button"
                onClick={handlePlayClick}
                className="absolute inset-0 flex items-center justify-center bg-black/20 transition-colors hover:bg-black/30"
                aria-label="영상 재생"
              >
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg ring-2 ring-background/80 transition-transform group-hover:scale-105">
                  <Play className="h-6 w-6 fill-current" />
                </span>
              </button>
            )}
          </>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center opacity-30">
            <FileText className="h-16 w-16 text-muted-foreground" />
          </div>
        )}
      </div>

      <div className="p-4">
        <h3 className="font-semibold text-card-foreground line-clamp-1">{video.title}</h3>
        <div className="mt-2 flex items-center gap-2">
          <span className="text-sm text-muted-foreground">{video.date}</span>
          <Badge
            variant={video.status === "처리 완료" ? "default" : "secondary"}
            className="text-xs"
          >
            {video.status}
          </Badge>
        </div>

        <div className="mt-4 flex gap-2">
          <Link to={`/transcript/${video.id}`} className="flex-1">
            <Button variant="outline" size="sm" className="w-full gap-1.5 text-xs">
              <FileText className="h-3.5 w-3.5" />
              스크립트 보기
            </Button>
          </Link>
          <Link to={`/quiz/generate/${video.id}`} className="flex-1">
            <Button variant="outline" size="sm" className="w-full gap-1.5 text-xs">
              <Brain className="h-3.5 w-3.5" />
              퀴즈 만들기
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
