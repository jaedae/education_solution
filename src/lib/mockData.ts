export interface Video {
  id: string;
  title: string;
  date: string;
  status: "처리중" | "처리 완료";
  thumbnail?: string;
}

export interface TranscriptSegment {
  id: string;
  start: string;
  end: string;
  text: string;
}

export interface QuizQuestion {
  id: number;
  question: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
  videoTimestamp: { start: string; end: string };
}

export const mockVideos: Video[] = [
  { id: "1", title: "한국사 - 조선시대의 정치", date: "2024-05-20", status: "처리 완료" },
  { id: "2", title: "과학 - 세포의 구조와 기능", date: "2024-05-20", status: "처리 완료" },
  { id: "3", title: "영어 - 관계대명사 정리", date: "2024-05-18", status: "처리 완료" },
  { id: "4", title: "수학 - 미적분의 기초", date: "2024-05-15", status: "처리중" },
];

export const mockTranscript: TranscriptSegment[] = [
  { id: "1", start: "0:00", end: "0:15", text: "안녕하세요, 오늘은 조선시대의 정치 체제에 대해 알아보겠습니다." },
  { id: "2", start: "0:15", end: "0:32", text: "조선은 1392년 이성계에 의해 건국되었으며, 유교를 국가 이념으로 삼았습니다." },
  { id: "3", start: "0:32", end: "0:48", text: "의정부와 6조를 중심으로 정치가 운영되었고, 삼사가 견제 기능을 담당했습니다." },
  { id: "4", start: "0:48", end: "1:05", text: "특히 사헌부, 사간원, 홍문관은 언론 기관으로서 왕권을 견제하는 역할을 했습니다." },
  { id: "5", start: "1:05", end: "1:22", text: "세종대왕 시기에는 집현전을 설치하여 학문 연구를 장려했습니다." },
];

export const mockQuizQuestions: QuizQuestion[] = [
  {
    id: 1,
    question: "조선을 건국한 인물은 누구인가요?",
    options: ["이성계", "정도전", "이방원", "세종대왕"],
    correctAnswer: 0,
    explanation: "조선은 1392년 이성계에 의해 건국되었습니다. 이성계는 위화도 회군을 통해 고려를 무너뜨리고 새 왕조를 세웠습니다.",
    videoTimestamp: { start: "0:15", end: "0:32" },
  },
  {
    id: 2,
    question: "조선의 국가 이념은 무엇이었나요?",
    options: ["불교", "유교", "도교", "천도교"],
    correctAnswer: 1,
    explanation: "조선은 유교(성리학)를 국가 이념으로 삼아 통치 체제를 구축했습니다.",
    videoTimestamp: { start: "0:15", end: "0:32" },
  },
  {
    id: 3,
    question: "조선시대 언론 기관에 해당하지 않는 것은?",
    options: ["사헌부", "사간원", "홍문관", "의정부"],
    correctAnswer: 3,
    explanation: "의정부는 최고 행정기관이며, 사헌부·사간원·홍문관이 삼사로서 언론 기능을 담당했습니다.",
    videoTimestamp: { start: "0:48", end: "1:05" },
  },
  {
    id: 4,
    question: "세종대왕이 학문 연구를 위해 설치한 기관은?",
    options: ["성균관", "집현전", "규장각", "승정원"],
    correctAnswer: 1,
    explanation: "세종대왕은 집현전을 설치하여 학자들의 연구를 장려하고 한글 창제의 기반을 마련했습니다.",
    videoTimestamp: { start: "1:05", end: "1:22" },
  },
  {
    id: 5,
    question: "조선시대 정치를 운영한 핵심 행정 기구는?",
    options: ["의정부와 6조", "삼사", "집현전", "승정원"],
    correctAnswer: 0,
    explanation: "조선의 행정은 의정부와 6조(이·호·예·병·형·공)를 중심으로 운영되었습니다.",
    videoTimestamp: { start: "0:32", end: "0:48" },
  },
];
