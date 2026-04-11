import { formatLocalDateYmd } from "@/lib/utils";

export interface Video {
  id: string;
  title: string;
  date: string;
  status: "처리중" | "처리 완료";
  thumbnail?: string;
  /** 라이브러리 카드 미리보기용(있으면 `<video src>` — 예: 업로드 후 CDN URL) */
  playbackUrl?: string;
  /** IndexedDB에만 있는 사용자 업로드 영상 */
  isLocalUpload?: boolean;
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

/** examples/chosun.mp4(API로 제공) 와 짝 — 고정 예제 */
export const CHOSUN_EXAMPLE_VIDEO_ID = "example-chosun";

/** examples/war.mp4(API로 제공) 와 짝 — 고정 예제 */
export const WAR_EXAMPLE_VIDEO_ID = "example-war";

function formatTranscriptTimestamp(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/** 중동·미국-이란 시나리오 샘플 스크립트 (각 구간 약 15초 가정) */
const WAR_SEGMENT_TEXTS: string[] = [
  "2026년 봄, 중동의 전운이 그 어느 때보다 짙게 깔려 있습니다.",
  "한때 동맹이었던 두 나라, 미국과 이란은 이제 서로의 심장을 겨누는 전쟁 상태에 돌입했습니다.",
  "도대체 무엇이 이들을 파국으로 몰고 간 것일까요? 오늘 그 원인을 파헤쳐 봅니다.",
  "직접적인 도화선은 이란의 핵 프로그램이었습니다.",
  "2025년 말, 이란이 핵무기 제조에 임박했다는 첩보가 입수되자, 미 행정부는 이스라엘과 함께 대규모 선제 타격을 감행했습니다.",
  "핵 합의 JCPOA의 완전한 붕괴, 2018년 탈퇴 이후 쌓인 불신이 폭발했습니다.",
  "지도부 암살 사건, 공습 과정에서 이란 핵심 지도층이 사망하며 보복의 악순환이 시작되었습니다.",
  "호르무즈 해협 봉쇄, 이란이 전 세계 원유 물동량의 20%가 지나는 길목을 막아서며 경제 전쟁으로 확산되었습니다.",
  "하지만 이들의 싸움은 최근의 일만은 아닙니다.",
  "1953년, 미국 CIA가 이란의 민주 정부를 전복시킨 사건은 반미 정서의 씨앗이 되었습니다.",
  "1979년 이란 혁명, 친미 왕정을 무너뜨리고 수립된 이슬람 공화국, 그리고 444일간의 미 대사관 인질 사건으로 양국 관계는 완전히 단절됩니다.",
  "1980년대 이란-이라크 전쟁 당시 미국이 이라크를 지원하며 적대감은 고착화되었습니다.",
  "이란은 중동 곳곳에서 '저항의 축'이라 불리는 세력을 지원하며 미국의 영향력에 맞서 왔습니다.",
  "레바논의 헤즈볼라, 예멘의 후티 반군, 가자의 하마스까지.",
  "미국은 이들을 테러 배후로 지목하며 이란의 팔다리를 자르려 해왔죠.",
  "현재 이 전쟁은 단순한 군사 충돌을 넘어 전 세계 경제를 흔들고 있습니다.",
  "유가는 폭등했고, 전 세계 공급망은 마비되었습니다.",
  "미국 내에서도 '끝없는 전쟁'에 대한 비판과 '안보를 위한 결단'이라는 주장이 팽팽히 맞서고 있습니다.",
  "역사적 원한, 핵무기 공포, 그리고 지역 패권 다툼, 이 세 가지가 뒤섞여 탄생한 2026년의 비극.",
  "과연 이 전쟁의 끝엔 평화가 있을까요, 아니면 더 큰 혼돈이 기다리고 있을까요? 시청해 주셔서 감사합니다.",
];

export const mockWarTranscript: TranscriptSegment[] = WAR_SEGMENT_TEXTS.map((text, i) => {
  const startSec = i * 15;
  const endSec = (i + 1) * 15;
  return {
    id: String(i + 1),
    start: formatTranscriptTimestamp(startSec),
    end: formatTranscriptTimestamp(endSec),
    text,
  };
});

/** 샘플 카드도 표시 시점의 로컬 오늘 날짜로 처리 완료일 표시 */
const sampleCompletedDateYmd = formatLocalDateYmd();

export const mockVideos: Video[] = [
  {
    id: CHOSUN_EXAMPLE_VIDEO_ID,
    title: "한국사 - 조선시대의 정치 (샘플)",
    date: sampleCompletedDateYmd,
    status: "처리 완료",
  },
  {
    id: WAR_EXAMPLE_VIDEO_ID,
    title: "2026, 미국과 이란 — 중동 전쟁의 뿌리 (샘플)",
    date: sampleCompletedDateYmd,
    status: "처리 완료",
  },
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

export const mockWarQuizQuestions: QuizQuestion[] = [
  {
    id: 1,
    question: "영상에서 전쟁의 직접적인 도화선으로 제시한 것은 무엇인가요?",
    options: ["이란의 핵 프로그램", "유가 폭등", "호르무즈 해협 지리", "이란 혁명"],
    correctAnswer: 0,
    explanation: "나레이션에서 직접적인 도화선은 이란의 핵 프로그램이었다고 설명합니다.",
    videoTimestamp: { start: "0:45", end: "1:00" },
  },
  {
    id: 2,
    question: "선제 타격에 미국 행정부와 함께했다고 언급된 나라는?",
    options: ["이스라엘", "사우디아라비아", "이라크", "튀르키예"],
    correctAnswer: 0,
    explanation: "미 행정부가 이스라엘과 함께 대규모 선제 타격을 감행했다고 합니다.",
    videoTimestamp: { start: "1:00", end: "1:15" },
  },
  {
    id: 3,
    question: "핵 합의 JCPOA와 관련해 언급된 시점은?",
    options: ["2018년 미국 탈퇴 이후 불신", "1979년 이란 혁명 직후", "1953년 CIA 개입", "1980년 양국 단교"],
    correctAnswer: 0,
    explanation: "2018년 탈퇴 이후 쌓인 불신이 JCPOA 붕괴와 연결된다고 설명합니다.",
    videoTimestamp: { start: "1:15", end: "1:30" },
  },
  {
    id: 4,
    question: "'저항의 축' 지원과 관련해 예로 나온 세력이 아닌 것은?",
    options: ["헤즈볼라", "후티 반군", "하마스", "이라크 쿠르드"],
    correctAnswer: 3,
    explanation: "레바논 헤즈볼라, 예멘 후티, 가자 하마스가 언급됩니다. 이라크 쿠르드는 목록에 없습니다.",
    videoTimestamp: { start: "3:00", end: "3:30" },
  },
  {
    id: 5,
    question: "호르무즈 해협 봉쇄가 전 세계 원유 물동량의 몇 %에 해당한다고 했나요?",
    options: ["약 20%", "약 5%", "약 50%", "약 1%"],
    correctAnswer: 0,
    explanation: "전 세계 원유 물동량의 20%가 그 길목을 지난다고 설명합니다.",
    videoTimestamp: { start: "1:45", end: "2:15" },
  },
];
