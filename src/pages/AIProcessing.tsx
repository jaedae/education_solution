import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, Circle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CHOSUN_EXAMPLE_VIDEO_ID } from "@/lib/mockData";
import { Progress } from "@/components/ui/progress";

const steps = [
  { label: "업로드", key: "upload" },
  { label: "처리중", key: "processing" },
  { label: "완료", key: "done" },
];

const AIProcessing = () => {
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(1);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setProgress((p) => {
        if (p >= 100) {
          clearInterval(timer);
          setCurrentStep(2);
          return 100;
        }
        return p + 2;
      });
    }, 100);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="container flex min-h-[calc(100vh-4rem)] max-w-xl items-center justify-center py-8">
      <div className="w-full rounded-2xl border bg-card p-8 shadow-sm">
        {/* Steps */}
        <div className="mb-10 flex items-center justify-between">
          {steps.map((step, i) => (
            <div key={step.key} className="flex flex-1 items-center">
              <div className="flex flex-col items-center gap-1.5">
                {i < currentStep ? (
                  <CheckCircle2 className="h-7 w-7 text-accent" />
                ) : i === currentStep ? (
                  <div className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-accent">
                    <div className="h-3 w-3 rounded-full bg-accent" />
                  </div>
                ) : (
                  <Circle className="h-7 w-7 text-muted-foreground/40" />
                )}
                <span className={`text-xs font-medium ${i <= currentStep ? "text-foreground" : "text-muted-foreground"}`}>
                  {step.label}
                </span>
              </div>
              {i < steps.length - 1 && (
                <div className={`mx-2 h-0.5 flex-1 rounded ${i < currentStep ? "bg-accent" : "bg-border"}`} />
              )}
            </div>
          ))}
        </div>

        {currentStep < 2 ? (
          <div className="flex flex-col items-center gap-6 text-center">
            <h2 className="text-2xl font-bold text-foreground">스크립트를 추출하는 중입니다</h2>

            {/* Skeleton preview */}
            <div className="flex w-full gap-4 rounded-lg bg-muted/50 p-4">
              <div className="h-16 w-16 flex-shrink-0 rounded-md bg-muted" />
              <div className="flex flex-1 flex-col gap-2">
                <div className="h-3 w-3/4 rounded bg-muted" />
                <div className="h-3 w-full rounded bg-muted" />
                <div className="h-3 w-5/6 rounded bg-muted" />
                <div className="h-3 w-1/2 rounded bg-muted" />
              </div>
            </div>

            <Progress value={progress} className="h-2 w-full" />

            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />

            <Button variant="outline" onClick={() => navigate("/")}>
              취소
            </Button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4 text-center">
            <CheckCircle2 className="h-14 w-14 text-success" />
            <h2 className="text-2xl font-bold text-foreground">처리 완료!</h2>
            <p className="text-muted-foreground">스크립트 추출이 완료되었습니다</p>
            <Button onClick={() => navigate(`/transcript/${CHOSUN_EXAMPLE_VIDEO_ID}`)} className="mt-2">
              스크립트 보기
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default AIProcessing;
