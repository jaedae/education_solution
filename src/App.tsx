import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Layout from "./components/Layout";
import Index from "./pages/Index";
import VideoUpload from "./pages/VideoUpload";
import AIProcessing from "./pages/AIProcessing";
import TranscriptReview from "./pages/TranscriptReview";
import QuizGenerate from "./pages/QuizGenerate";
import QuizTake from "./pages/QuizTake";
import QuizResult from "./pages/QuizResult";
import QuizReview from "./pages/QuizReview";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Index />} />
            <Route path="/upload" element={<VideoUpload />} />
            <Route path="/processing/:videoId" element={<AIProcessing />} />
            <Route path="/transcript/:videoId" element={<TranscriptReview />} />
            <Route path="/quiz/generate/:videoId" element={<QuizGenerate />} />
            <Route path="/quiz/take/:videoId" element={<QuizTake />} />
            <Route path="/quiz/result" element={<QuizResult />} />
            <Route path="/quiz/review/:questionId" element={<QuizReview />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
