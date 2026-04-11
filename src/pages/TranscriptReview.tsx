import { Fragment, useState, useMemo, useRef, useCallback, useEffect } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ArrowLeft, Search, Save, Brain } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { mockVideos, type TranscriptSegment } from "@/lib/mockData";
import {
  getBuiltinExampleStoredTranscript,
  getDefaultMockTranscriptForVideo,
  isBuiltinExampleVideoId,
} from "@/lib/builtinExamples";
import { parseTimestampToSeconds } from "@/lib/parseTimestamp";
import {
  groupTranscriptSegmentsByTimeWindow,
  TRANSCRIPT_DISPLAY_GROUP_SEC,
} from "@/lib/transcriptTimeGroups";
import { normalizeTranscriptDisplayText } from "@/lib/transcriptDisplay";
import { UploadedVideoPlayer } from "@/components/UploadedVideoPlayer";
import { loadPersistedTranscriptPayload } from "@/lib/uploadedVideoStore";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type TranscriptLocationState = {
  segments?: TranscriptSegment[];
  transcript?: string;
  title?: string;
  /** 업로드 직후 blob: 재생용 (새로고침 시 소실) */
  videoPreviewUrl?: string;
};

const TranscriptReview = () => {
  const { videoId } = useParams();
  const location = useLocation();
  const routeState = (location.state ?? null) as TranscriptLocationState | null;
  const [previewBlobUrl] = useState<string | undefined>(
    () => routeState?.videoPreviewUrl,
  );
  useEffect(() => {
    return () => {
      if (previewBlobUrl) {
        URL.revokeObjectURL(previewBlobUrl);
      }
    };
  }, [previewBlobUrl]);

  const [idbPayload, setIdbPayload] = useState<TranscriptLocationState | null>(null);
  const [idbReady, setIdbReady] = useState(false);

  useEffect(() => {
    if (!videoId || isBuiltinExampleVideoId(videoId)) {
      setIdbPayload(null);
      setIdbReady(true);
      return;
    }
    setIdbReady(false);
    let cancelled = false;
    void loadPersistedTranscriptPayload(videoId).then((data) => {
      if (cancelled) return;
      if (data && (data.segments?.length || data.transcript?.trim())) {
        setIdbPayload({
          segments: data.segments,
          transcript: data.transcript,
          title: data.title,
        });
      } else {
        setIdbPayload(null);
      }
      setIdbReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [videoId]);

  const sessionPayload = useMemo(() => {
    if (!videoId) return null;
    try {
      const raw = sessionStorage.getItem(`transcript:${videoId}`);
      if (raw) return JSON.parse(raw) as TranscriptLocationState;
    } catch {
      /* 세션 파싱 실패 */
    }
    return null;
  }, [videoId]);

  const builtinPayload = useMemo((): TranscriptLocationState | null => {
    const b = getBuiltinExampleStoredTranscript(videoId);
    if (!b) return null;
    return { segments: b.segments, transcript: b.transcript, title: b.title };
  }, [videoId]);

  const merged = routeState ?? sessionPayload ?? idbPayload ?? builtinPayload;

  const videoMeta = mockVideos.find((v) => v.id === videoId);
  const [title, setTitle] = useState(
    () => routeState?.title ?? sessionPayload?.title ?? videoMeta?.title ?? "영상",
  );

  useEffect(() => {
    if (merged?.title) {
      setTitle(merged.title);
    }
  }, [merged?.title]);

  const segments = useMemo(() => {
    const raw =
      merged?.segments?.length
        ? merged.segments
        : videoId && !isBuiltinExampleVideoId(videoId)
          ? []
          : getDefaultMockTranscriptForVideo(videoId);
    return raw.map((s) => ({
      ...s,
      text: normalizeTranscriptDisplayText(s.text),
    }));
  }, [merged, videoId]);

  const [search, setSearch] = useState("");
  const filtered = segments.filter((s) =>
    search ? s.text.includes(search) : true,
  );

  const timeGroups = useMemo(
    () => groupTranscriptSegmentsByTimeWindow(filtered),
    [filtered],
  );

  const videoRef = useRef<HTMLVideoElement>(null);

  const seekToSegmentStart = useCallback((startTimecode: string) => {
    const el = videoRef.current;
    if (!el) {
      return;
    }
    el.currentTime = parseTimestampToSeconds(startTimecode);
    void el.play().catch(() => {
      /* 자동 재생 제한 등은 사용자가 재생 버튼으로 재시도 */
    });
  }, []);

  const showIdbLoading =
    videoId && !isBuiltinExampleVideoId(videoId) && !idbReady && !routeState && !sessionPayload;

  return (
    <div className="container py-6">
      {/* Top Bar */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Link to="/">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="max-w-xs font-medium"
        />
        <div className="flex-1" />
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="검색"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-48 pl-9"
          />
        </div>
        <Button variant="outline" className="gap-1.5">
          <Save className="h-4 w-4" />
          저장
        </Button>
        <Link to={`/quiz/generate/${videoId}`}>
          <Button className="gap-1.5">
            <Brain className="h-4 w-4" />
            퀴즈 만들기
          </Button>
        </Link>
      </div>

      <div className="mb-6 max-w-4xl overflow-hidden rounded-xl bg-muted">
        <UploadedVideoPlayer
          ref={videoRef}
          videoId={videoId}
          previewObjectUrl={previewBlobUrl}
        />
      </div>

      {showIdbLoading ? (
        <p className="mb-4 text-sm text-muted-foreground">저장된 스크립트를 불러오는 중…</p>
      ) : null}

      {!showIdbLoading &&
      idbReady &&
      videoId &&
      !isBuiltinExampleVideoId(videoId) &&
      !merged?.segments?.length ? (
        <p className="mb-4 text-sm text-destructive">
          이 영상에 저장된 스크립트가 없습니다. 다시 업로드해 주세요.
        </p>
      ) : null}

      {/* Transcript Table — 시간 창(기본 1분) 단위 구간 헤더 + 짧은 행 */}
      <p className="mb-2 text-xs text-muted-foreground">
        스크립트는{" "}
        {TRANSCRIPT_DISPLAY_GROUP_SEC >= 60
          ? `${TRANSCRIPT_DISPLAY_GROUP_SEC / 60}분`
          : `${TRANSCRIPT_DISPLAY_GROUP_SEC}초`}{" "}
        단위 구간으로 묶어 보여 줍니다. (서버 STT는 짧은 시간 단위로 잘라 저장)
      </p>
      <div className="rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[100px]">시작</TableHead>
              <TableHead className="w-[100px]">끝</TableHead>
              <TableHead>텍스트</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {timeGroups.length === 0 ? (
              <TableRow>
                <TableCell colSpan={3} className="py-8 text-center text-muted-foreground">
                  표시할 스크립트가 없습니다.
                </TableCell>
              </TableRow>
            ) : (
              timeGroups.map((group) => (
                <Fragment key={group.rangeLabel}>
                  <TableRow className="bg-muted/60 hover:bg-muted/60">
                    <TableCell
                      colSpan={3}
                      className="py-2.5 text-sm font-semibold text-foreground"
                    >
                      구간 {group.rangeLabel}
                    </TableCell>
                  </TableRow>
                  {group.segments.map((seg) => (
                    <TableRow
                      key={seg.id}
                      role="button"
                      tabIndex={0}
                      className="group cursor-pointer hover:bg-muted/50"
                      onClick={() => seekToSegmentStart(seg.start)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          seekToSegmentStart(seg.start);
                        }
                      }}
                    >
                      <TableCell className="font-mono text-sm text-muted-foreground">
                        {seg.start}
                      </TableCell>
                      <TableCell className="font-mono text-sm text-muted-foreground">
                        {seg.end}
                      </TableCell>
                      <TableCell className="text-foreground">{seg.text}</TableCell>
                    </TableRow>
                  ))}
                </Fragment>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};

export default TranscriptReview;
