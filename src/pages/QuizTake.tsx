import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { type QuizQuestion } from "@/lib/mockData";
import { getDefaultMockQuizQuestionsForVideo } from "@/lib/builtinExamples";

type LocationState = {
  questions?: QuizQuestion[];
};

const QuizTake = () => {
  const navigate = useNavigate();
  const { videoId } = useParams();
  const location = useLocation();
  const state = (location.state ?? null) as LocationState | null;

  const [questions, setQuestions] = useState<QuizQuestion[]>(() =>
    state?.questions?.length ? state.questions : getDefaultMockQuizQuestionsForVideo(videoId),
  );

  useEffect(() => {
    if (state?.questions?.length) {
      setQuestions(state.questions);
    }
  }, [state?.questions]);

  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>(() =>
    Array(
      state?.questions?.length ?? getDefaultMockQuizQuestionsForVideo(videoId).length,
    ).fill(null),
  );

  useEffect(() => {
    setAnswers(Array(questions.length).fill(null));
    setCurrent(0);
  }, [questions]);

  const q = questions[current];
  const total = questions.length;

  const selectAnswer = (idx: number) => {
    const next = [...answers];
    next[current] = idx;
    setAnswers(next);
  };

  const handleFinish = () => {
    navigate("/quiz/result", { state: { answers, questions, videoId } });
  };

  if (!q) {
    return (
      <div className="container py-12 text-center text-muted-foreground">
        문제가 없습니다.
        <Button className="mt-4 block mx-auto" variant="outline" onClick={() => navigate(`/quiz/generate/${videoId ?? ""}`)}>
          퀴즈 생성으로
        </Button>
      </div>
    );
  }

  return (
    <div className="container py-8">
      <div className="mx-auto max-w-2xl">
        <div className="mb-2 text-sm font-medium text-muted-foreground">
          {current + 1} / {total}
        </div>
        <Progress value={((current + 1) / total) * 100} className="mb-8 h-2" />

        <div className="mb-8 rounded-xl bg-muted/50 p-6">
          <p className="text-lg font-semibold leading-relaxed text-foreground">{q.question}</p>
        </div>

        <div className="space-y-3">
          {q.options.map((opt, i) => (
            <button
              key={i}
              type="button"
              onClick={() => selectAnswer(i)}
              className={`flex w-full items-center gap-4 rounded-xl border px-5 py-4 text-left transition-all ${
                answers[current] === i
                  ? "border-accent bg-accent/10 ring-1 ring-accent"
                  : "border-border bg-card hover:border-accent/50 hover:bg-muted/30"
              }`}
            >
              <span
                className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-sm font-bold ${
                  answers[current] === i
                    ? "bg-accent text-accent-foreground"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {i + 1}
              </span>
              <span className="text-foreground">{opt}</span>
            </button>
          ))}
        </div>

        <div className="mt-10 flex items-center justify-between gap-4">
          <Button variant="outline" disabled={current === 0} onClick={() => setCurrent((c) => c - 1)}>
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
