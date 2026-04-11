import { forwardRef, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { getUploadedVideoRecord } from "@/lib/uploadedVideoStore";
import {
  getBuiltinExampleVideoUrl,
  isBuiltinExampleVideoId,
} from "@/lib/builtinExamples";

export type UploadedVideoPlayerProps = {
  videoId: string | undefined;
  className?: string;
  /** 업로드 직후 navigate state의 blob: URL — IndexedDB보다 늦게 열려도 즉시 재생 */
  previewObjectUrl?: string;
};

/**
 * 업로드 영상(IndexedDB·blob URL) 또는 고정 예제(리포 examples/*.mp4 → /education_solution/examples/…) 재생.
 */
export const UploadedVideoPlayer = forwardRef<HTMLVideoElement, UploadedVideoPlayerProps>(
  function UploadedVideoPlayer({ videoId, className, previewObjectUrl }, ref) {
    const [objectUrl, setObjectUrl] = useState<string | null>(null);
    const [staticSrc, setStaticSrc] = useState<string | null>(null);
    const [phase, setPhase] = useState<"loading" | "empty" | "ready" | "error">("loading");
    const objectUrlRef = useRef<string | null>(null);

    useEffect(() => {
      if (!videoId) {
        setPhase("empty");
        setObjectUrl(null);
        setStaticSrc(null);
        return;
      }

      if (isBuiltinExampleVideoId(videoId)) {
        if (objectUrlRef.current) {
          URL.revokeObjectURL(objectUrlRef.current);
          objectUrlRef.current = null;
        }
        setObjectUrl(null);
        setStaticSrc(getBuiltinExampleVideoUrl(videoId) ?? null);
        setPhase("ready");
        return () => {
          setStaticSrc(null);
        };
      }

      let cancelled = false;
      setPhase("loading");
      setObjectUrl(null);
      setStaticSrc(null);
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }

      if (previewObjectUrl) {
        setStaticSrc(previewObjectUrl);
        setPhase("ready");
      }

      getUploadedVideoRecord(videoId)
        .then((record) => {
          if (cancelled) {
            return;
          }
          if (record) {
            const url = URL.createObjectURL(record.blob);
            if (cancelled) {
              URL.revokeObjectURL(url);
              return;
            }
            objectUrlRef.current = url;
            setObjectUrl(url);
            setStaticSrc(null);
            setPhase("ready");
            return;
          }
          if (previewObjectUrl) {
            setPhase("ready");
            setStaticSrc(previewObjectUrl);
            return;
          }
          setPhase("empty");
        })
        .catch(() => {
          if (cancelled) {
            return;
          }
          if (previewObjectUrl) {
            setPhase("ready");
            setStaticSrc(previewObjectUrl);
          } else {
            setPhase("error");
          }
        });

      return () => {
        cancelled = true;
        if (objectUrlRef.current) {
          URL.revokeObjectURL(objectUrlRef.current);
          objectUrlRef.current = null;
        }
      };
    }, [videoId, previewObjectUrl]);

    const placeholderClass = cn(
      "flex aspect-video w-full items-center justify-center rounded-xl bg-muted px-4 text-center text-sm text-muted-foreground",
      className,
    );

    if (!videoId || phase === "empty") {
      return (
        <div className={placeholderClass}>
          이 브라우저에 저장된 업로드 영상이 없습니다. 재생하려면 영상 업로드부터 진행해 주세요.
        </div>
      );
    }

    if (phase === "loading") {
      return <div className={placeholderClass}>영상 불러오는 중…</div>;
    }

    const src = staticSrc ?? objectUrl;
    if (phase === "error" || !src) {
      return <div className={placeholderClass}>영상을 불러오지 못했습니다.</div>;
    }

    return (
      <video
        ref={ref}
        controls
        playsInline
        preload="metadata"
        className={cn("aspect-video w-full rounded-xl bg-black object-contain", className)}
        src={src}
      />
    );
  },
);
