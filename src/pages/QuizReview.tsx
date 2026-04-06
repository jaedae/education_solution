import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { mockQuizQuestions, type QuizQuestion } from "@/lib/mockData";

const QuizReview = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { question, userAnswer } = (location.state || {}) as {
    question?: QuizQuestion;
    userAnswer?: number;
  };
  const q = question || mockQuizQuestions[0];

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <div className="container flex-1 py-6">
        {/* Header */}
        <div className="mb-6 flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <h1 className="text-xl font-bold text-foreground">문제 {q.id} 해설</h1>
        </div>

        {/* Video Player */}
        <div className="mb-6 overflow-hidden rounded-xl bg-muted">
          <div className="flex aspect-video items-center justify-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/70">
              <Play className="h-7 w-7 text-primary-foreground" />
            </div>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Explanation */}
          <div className="space-y-4">
            <div className="rounded-xl border bg-card p-4">
              <p className="font-bold text-foreground">정답: {q.correctAnswer + 1}번</p>
            </div>
            <div className="rounded-xl border bg-card p-4 leading-relaxed text-foreground">
              {q.explanation}
            </div>
          </div>

          {/* Timestamp */}
          <div className="flex flex-col items-center justify-center rounded-xl border bg-card p-6">
            <p className="mb-3 text-lg font-semibold text-foreground">
              {q.videoTimestamp.start} ~ {q.videoTimestamp.end}
            </p>
            <Button className="gap-2">
              <Play className="h-4 w-4" />
              해당 구간부터 재생
            </Button>
          </div>
        </div>
      </div>

      {/* Bottom Nav */}
      <div className="border-t bg-card">
        <div className="container flex items-center justify-between py-4">
          <Button variant="outline" onClick={() => navigate(-1)}>
            이전 문제
          </Button>
          <Button onClick={() => navigate(-1)}>다음 문제</Button>
        </div>
      </div>
    </div>
  );
};

export default QuizReview;
