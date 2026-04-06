import { Link } from "react-router-dom";
import { Upload, FileText, Brain, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { mockVideos } from "@/lib/mockData";

const Index = () => {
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
        {mockVideos.map((video) => (
          <div
            key={video.id}
            className="group overflow-hidden rounded-xl border bg-card shadow-sm transition-all hover:shadow-md"
          >
            {/* Thumbnail */}
            <div className="relative aspect-video bg-muted">
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/80 opacity-0 transition-opacity group-hover:opacity-100">
                  <Play className="h-5 w-5 text-primary-foreground" />
                </div>
              </div>
              <div className="absolute inset-0 flex items-center justify-center opacity-30">
                <FileText className="h-16 w-16 text-muted-foreground" />
              </div>
            </div>

            {/* Info */}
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

              {/* Actions */}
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
        ))}
      </div>
    </div>
  );
};

export default Index;
