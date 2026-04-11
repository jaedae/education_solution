import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import type { TranscriptSegment } from "@/lib/mockData";
import { getBuiltinExampleStoredTranscript, isBuiltinExampleVideoId } from "@/lib/builtinExamples";
import { generateQuizFromTranscript } from "@/lib/quizApi";
import { loadPersistedTranscriptPayload } from "@/lib/uploadedVideoStore";

type StoredTranscript = {
  segments?: TranscriptSegment[];
  transcript?: string;
  title?: string;
};

const QuizGenerate = () => {
  const { videoId } = useParams();
  const navigate = useNavigate();
  const [stored, setStored] = useState<StoredTranscript | null>(null);
  const [storedReady, setStoredReady] = useState(false);

  useEffect(() => {
    if (!videoId) {
      setStored(null);
      setStoredReady(true);
      return;
    }

    setStoredReady(false);

    try {
      const raw = sessionStorage.getItem(`transcript:${videoId}`);
      if (raw) {
        setStored(JSON.parse(raw) as StoredTranscript);
        setStoredReady(true);
        return;
      }
    } catch {
      /* 세션 파싱 실패 → IndexedDB 등 시도 */
    }

    const builtin = getBuiltinExampleStoredTranscript(videoId);
    if (builtin) {
      setStored(builtin);
      setStoredReady(true);
      return;
    }

    void loadPersistedTranscriptPayload(videoId).then((data) => {
      if (data && (data.segments?.length || data.transcript?.trim())) {
        setStored({
          segments: data.segments,
          transcript: data.transcript ?? "",
          title: data.title,
        });
      } else {
        setStored(null);
      }
      setStoredReady(true);
    });
  }, [videoId]);

  const [difficulty, setDifficulty] = useState("보통");
  const [count, setCount] = useState(10);
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [shuffleOptions, setShuffleOptions] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleGenerate = async () => {
    if (!videoId) {
      toast.error("동영상 ID가 없습니다.");
      return;
    }
    if (!storedReady) {
      toast.error("스크립트를 불러오는 중입니다. 잠시 후 다시 시도하세요.");
      return;
    }
    if (!stored?.segments?.length && !stored?.transcript?.trim()) {
      toast.error("스크립트가 없습니다. 먼저 영상을 업로드해 STT를 완료하세요.");
      return;
    }

    setLoading(true);
    try {
      const questions = await generateQuizFromTranscript({
        transcript: stored.transcript,
        segments: stored.segments,
        difficulty,
        count,
        shuffleQuestions,
        shuffleOptions,
      });
      toast.success(`문제 ${questions.length}개 생성됨`);
      navigate(`/quiz/take/${videoId}`, { state: { questions } });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "퀴즈 생성 중 오류";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const showLoadingHint =
    !storedReady && videoId && !isBuiltinExampleVideoId(videoId);

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border bg-card shadow-lg">
        <div className="rounded-t-2xl bg-primary px-6 py-5">
          <h1 className="text-center text-2xl font-bold text-primary-foreground">AI 퀴즈 생성</h1>
        </div>

        <div className="space-y-6 p-6">
          {showLoadingHint ? (
            <p className="text-sm text-muted-foreground">저장된 스크립트를 불러오는 중…</p>
          ) : null}

          {!storedReady ? null : !stored?.segments?.length && !stored?.transcript?.trim() ? (
            <p className="text-sm text-destructive">
              저장된 스크립트가 없습니다. 업로드·스크립트 확인 후 다시 오세요.
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              Gemini로 현재 영상 스크립트에서 객관식을 만듭니다.
            </p>
          )}

          <div className="space-y-3">
            <Label className="text-base font-semibold">난이도</Label>
            <RadioGroup value={difficulty} onValueChange={setDifficulty} className="flex gap-4">
              {["쉬움", "보통", "어려움"].map((d) => (
                <div key={d} className="flex items-center gap-2">
                  <RadioGroupItem value={d} id={d} />
                  <Label htmlFor={d} className="cursor-pointer">
                    {d}
                  </Label>
                </div>
              ))}
            </RadioGroup>
          </div>

          <div className="space-y-2">
            <Label className="text-base font-semibold">문항 수</Label>
            <Input
              type="number"
              min={1}
              max={50}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="w-24"
            />
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label className="text-base">문항 순서 랜덤</Label>
              <Switch checked={shuffleQuestions} onCheckedChange={setShuffleQuestions} />
            </div>
            <div className="flex items-center justify-between">
              <Label className="text-base">선지 순서 랜덤</Label>
              <Switch checked={shuffleOptions} onCheckedChange={setShuffleOptions} />
            </div>
          </div>

          <Button onClick={handleGenerate} className="w-full" size="lg" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                생성 중…
              </>
            ) : (
              "문제 생성"
            )}
          </Button>

          <button
            type="button"
            onClick={() => navigate(-1)}
            className="block w-full text-center text-sm text-muted-foreground underline hover:text-foreground"
          >
            돌아가기
          </button>
        </div>
      </div>
    </div>
  );
};

export default QuizGenerate;
