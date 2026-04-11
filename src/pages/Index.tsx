import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { mockVideos, type Video } from "@/lib/mockData";
import { getBuiltinExampleVideoUrl } from "@/lib/builtinExamples";
import { VideoLibraryCard } from "@/components/VideoLibraryCard";
import {
  LIBRARY_UPLOADS_CHANGED_EVENT,
  deleteUploadedVideo,
  listUploadedVideosForLibrary,
} from "@/lib/uploadedVideoStore";

function getLibraryPlaybackSrc(video: Video): string | undefined {
  if (video.playbackUrl) return video.playbackUrl;
  return getBuiltinExampleVideoUrl(video.id);
}

const Index = () => {
  const location = useLocation();
  const [localVideos, setLocalVideos] = useState<Video[]>([]);
  const [localPlaybackById, setLocalPlaybackById] = useState<Record<string, string>>({});
  const blobUrlsRef = useRef<string[]>([]);

  const revokeBlobUrls = useCallback(() => {
    blobUrlsRef.current.forEach(URL.revokeObjectURL);
    blobUrlsRef.current = [];
  }, []);

  const loadLocalUploadsFromIdb = useCallback(() => {
    revokeBlobUrls();
    void listUploadedVideosForLibrary()
      .then((items) => {
        const urls = items.map((it) => URL.createObjectURL(it.blob));
        blobUrlsRef.current = urls;
        const map: Record<string, string> = {};
        items.forEach((it, i) => {
          map[it.video.id] = urls[i]!;
        });
        setLocalVideos(items.map((x) => x.video));
        setLocalPlaybackById(map);
      })
      .catch((e) => {
        console.error("[라이브러리] IndexedDB 목록 실패", e);
      });
  }, [revokeBlobUrls]);

  /** 홈(/)에 올 때마다 목록 다시 읽기 — 업로드 후 뒤로 가도 즉시 반영 */
  useEffect(() => {
    if (location.pathname !== "/") {
      return;
    }
    loadLocalUploadsFromIdb();
    return () => {
      revokeBlobUrls();
    };
  }, [location.pathname, loadLocalUploadsFromIdb, revokeBlobUrls]);

  /** 같은 탭에서 저장/삭제 직후 갱신 */
  useEffect(() => {
    const onRefresh = () => {
      if (location.pathname !== "/") return;
      loadLocalUploadsFromIdb();
    };
    window.addEventListener(LIBRARY_UPLOADS_CHANGED_EVENT, onRefresh);
    return () => window.removeEventListener(LIBRARY_UPLOADS_CHANGED_EVENT, onRefresh);
  }, [location.pathname, loadLocalUploadsFromIdb]);

  const handleDeleteLocal = useCallback(async (videoId: string, title: string) => {
    if (
      !window.confirm(
        `「${title}」 영상을 이 브라우저에서 삭제할까요?\n저장된 스크립트와 파일이 함께 지워집니다.`,
      )
    ) {
      return;
    }
    try {
      await deleteUploadedVideo(videoId);
      /** deleteUploadedVideo 내부에서 notify → 위 리스너가 목록 재로드 */
      toast.success("삭제했습니다.");
    } catch (e) {
      console.error("[라이브러리] 삭제 실패", e);
      toast.error("삭제하지 못했습니다. 브라우저 저장소를 확인해 주세요.");
    }
  }, []);

  const gridVideos: Video[] = [...localVideos, ...mockVideos];

  return (
    <div className="container py-8">
      {/* Page Header */}
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">영상 라이브러리</h1>
          <p className="mt-1 text-muted-foreground">영상을 업로드하고 AI로 스크립트와 퀴즈를 생성하세요</p>
        </div>
        <Link to="/upload">
          <Button className="gap-2">
            <Upload className="h-4 w-4" />
            영상 업로드
          </Button>
        </Link>
      </div>

      {/* Video Grid */}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {gridVideos.map((video) => (
          <VideoLibraryCard
            key={video.id}
            video={video}
            playbackSrc={
              video.isLocalUpload ? localPlaybackById[video.id] : getLibraryPlaybackSrc(video)
            }
            onLocalDelete={
              video.isLocalUpload
                ? () => void handleDeleteLocal(video.id, video.title)
                : undefined
            }
          />
        ))}
      </div>
    </div>
  );
};

export default Index;
