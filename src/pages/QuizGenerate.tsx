import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";

const QuizGenerate = () => {
  const { videoId } = useParams();
  const navigate = useNavigate();
  const [difficulty, setDifficulty] = useState("보통");
  const [count, setCount] = useState(10);
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [shuffleOptions, setShuffleOptions] = useState(false);

  const handleGenerate = () => {
    navigate(`/quiz/take/${videoId}`);
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border bg-card shadow-lg">
        {/* Header */}
        <div className="rounded-t-2xl bg-primary px-6 py-5">
          <h1 className="text-center text-2xl font-bold text-primary-foreground">AI 퀴즈 생성</h1>
        </div>

        <div className="space-y-6 p-6">
          {/* Difficulty */}
          <div className="space-y-3">
            <Label className="text-base font-semibold">난이도</Label>
            <RadioGroup value={difficulty} onValueChange={setDifficulty} className="flex gap-4">
              {["쉬움", "보통", "어려움"].map((d) => (
                <div key={d} className="flex items-center gap-2">
                  <RadioGroupItem value={d} id={d} />
                  <Label htmlFor={d} className="cursor-pointer">{d}</Label>
                </div>
              ))}
            </RadioGroup>
          </div>

          {/* Question Count */}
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

          {/* Shuffle toggles */}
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

          <Button onClick={handleGenerate} className="w-full" size="lg">
            문제 생성
          </Button>

          <button
            onClick={() => navigate(-1)}
            className="block w-full text-center text-sm text-muted-foreground underline hover:text-foreground"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

export default QuizGenerate;
