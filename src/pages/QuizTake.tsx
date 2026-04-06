import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { mockQuizQuestions } from "@/lib/mockData";

const QuizTake = () => {
  const navigate = useNavigate();
  const questions = mockQuizQuestions;
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>(Array(questions.length).fill(null));

  const q = questions[current];
  const total = questions.length;

  const selectAnswer = (idx: number) => {
    const next = [...answers];
    next[current] = idx;
    setAnswers(next);
  };

  const handleFinish = () => {
    navigate("/quiz/result", { state: { answers, questions } });
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <div className="container flex-1 py-8">
        <div className="mx-auto max-w-2xl">
          {/* Progress */}
          <div className="mb-2 text-sm font-medium text-muted-foreground">
            {current + 1} / {total}
          </div>
          <Progress value={((current + 1) / total) * 100} className="mb-8 h-2" />

          {/* Question */}
          <div className="mb-8 rounded-xl bg-muted/50 p-6">
            <p className="text-lg font-semibold text-foreground leading-relaxed">{q.question}</p>
          </div>

          {/* Options */}
          <div className="space-y-3">
            {q.options.map((opt, i) => (
              <button
                key={i}
                onClick={() => selectAnswer(i)}
                className={`flex w-full items-center gap-4 rounded-xl border px-5 py-4 text-left transition-all ${
                  answers[current] === i
                    ? "border-accent bg-accent/10 ring-1 ring-accent"
                    : "border-border bg-card hover:border-accent/50 hover:bg-muted/30"
                }`}
              >
                <span className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-sm font-bold ${
                  answers[current] === i
                    ? "bg-accent text-accent-foreground"
                    : "bg-muted text-muted-foreground"
                }`}>
                  {i + 1}
                </span>
                <span className="text-foreground">{opt}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Nav */}
      <div className="border-t bg-card">
        <div className="container flex items-center justify-between py-4">
          <Button
            variant="outline"
            disabled={current === 0}
            onClick={() => setCurrent((c) => c - 1)}
          >
            이전
          </Button>
          {current < total - 1 ? (
            <Button onClick={() => setCurrent((c) => c + 1)}>다음</Button>
          ) : (
            <Button onClick={handleFinish}>제출</Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default QuizTake;
