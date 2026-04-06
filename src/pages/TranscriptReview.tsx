import { useState, useMemo } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ArrowLeft, Search, Save, Brain, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { mockTranscript, mockVideos, type TranscriptSegment } from "@/lib/mockData";

type TranscriptLocationState = {
  segments?: TranscriptSegment[];
  transcript?: string;
  title?: string;
};

function loadStoredTranscript(videoId: string | undefined): TranscriptLocationState | null {
  if (!videoId) return null;
  try {
    const raw = sessionStorage.getItem(`transcript:${videoId}`);
    if (!raw) return null;
    return JSON.parse(raw) as TranscriptLocationState;
  } catch {
    return null;
  }
}
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const TranscriptReview = () => {
  const { videoId } = useParams();
  const location = useLocation();
  const routeState = (location.state ?? null) as TranscriptLocationState | null;
  const stored = useMemo(() => loadStoredTranscript(videoId), [videoId, routeState]);
  const merged = routeState ?? stored;

  const video = mockVideos.find((v) => v.id === videoId) || mockVideos[0];
  const [search, setSearch] = useState("");
  const [title, setTitle] = useState(() => merged?.title ?? video.title);

  const segments = merged?.segments?.length ? merged.segments : mockTranscript;

  const filtered = segments.filter((s) =>
    search ? s.text.includes(search) : true
  );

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

      {/* Video Player */}
      <div className="mb-6 overflow-hidden rounded-xl bg-muted">
        <div className="flex aspect-video items-center justify-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/70">
            <Play className="h-7 w-7 text-primary-foreground" />
          </div>
        </div>
      </div>

      {/* Transcript Table */}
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
            {filtered.map((seg) => (
              <TableRow key={seg.id} className="group cursor-pointer hover:bg-muted/50">
                <TableCell className="font-mono text-sm text-muted-foreground">{seg.start}</TableCell>
                <TableCell className="font-mono text-sm text-muted-foreground">{seg.end}</TableCell>
                <TableCell className="text-foreground">{seg.text}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};

export default TranscriptReview;
