import { useLocation, useNavigate, Link } from "react-router-dom";
import { CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { type QuizQuestion } from "@/lib/mockData";
import { getDefaultMockQuizQuestionsForVideo } from "@/lib/builtinExamples";

const QuizResult = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const loc = (location.state || {}) as {
    answers?: (number | null)[];
    questions?: QuizQuestion[];
    videoId?: string;
  };
  const videoId = loc.videoId;
  const fallbackQs = getDefaultMockQuizQuestionsForVideo(videoId);
  const answers = loc.answers ?? [];
  const questions = loc.questions?.length ? loc.questions : fallbackQs;

  const correctCount = questions.reduce(
    (acc, q, i) => acc + (answers[i] === q.correctAnswer ? 1 : 0),
    0
  );
  const total = questions.length;
  const percentage = Math.round((correctCount / total) * 100);

  return (
    <div className="container max-w-2xl py-8">
      <h1 className="mb-6 text-2xl font-bold text-foreground">퀴즈 결과</h1>

      {/* Score Card */}
      <div className="mb-8 rounded-2xl bg-muted/50 p-8 text-center">
        <p className="text-6xl font-extrabold text-foreground">
          {correctCount} / {total}
        </p>
        <p className="mt-2 text-xl font-bold text-foreground">정답률 {percentage}%</p>
        <p className="mt-1 text-muted-foreground">
          총 {total}문제 중 {correctCount}문제 정답
        </p>
      </div>

      {/* Action Buttons */}
      <div className="mb-8 flex flex-wrap justify-center gap-3">
        <Button variant="outline" onClick={() => navigate(-1)}>
          틀린 문제만 다시
        </Button>
        <Button variant="outline" onClick={() => navigate(-1)}>
          전체 다시
        </Button>
        <Link to="/">
          <Button variant="outline">목록으로</Button>
        </Link>
      </div>

      {/* Detail Results */}
      <h2 className="mb-4 text-lg font-bold text-foreground">문제별 상세 결과</h2>
      <div className="space-y-3">
        {questions.map((q, i) => {
          const isCorrect = answers[i] === q.correctAnswer;
          return (
            <div
              key={q.id}
              className="flex items-center gap-3 rounded-xl border bg-card px-5 py-4"
            >
              {isCorrect ? (
                <CheckCircle2 className="h-6 w-6 flex-shrink-0 text-success" />
              ) : (
                <XCircle className="h-6 w-6 flex-shrink-0 text-destructive" />
              )}
              <span className="flex-1 text-foreground">
                Q{q.id}. {q.question} ({isCorrect ? "정답" : "오답"})
              </span>
              <Link
                to={`/quiz/review/${q.id}`}
                state={{ question: q, userAnswer: answers[i], videoId }}
              >
                <Button variant="outline" size="sm">
                  정답 풀이
                </Button>
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default QuizResult;
