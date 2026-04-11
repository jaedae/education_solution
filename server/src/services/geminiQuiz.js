import { GoogleGenerativeAI } from "@google/generative-ai";

/** 429 응답 메시지의 "retry in Ns" 파싱 → 초 (여유 +2초) */
function parseRetryDelaySec(message) {
  const m = String(message).match(/retry in ([\d.]+)\s*s/i);
  if (m) {
    return Math.min(120, Math.ceil(parseFloat(m[1])) + 2);
  }
  return 55;
}

function isRateLimitError(err) {
  const msg = err?.message ?? String(err);
  return /429|Too Many Requests|Quota exceeded|quota exceeded|RESOURCE_EXHAUSTED/i.test(msg);
}

/**
 * @param {import('@google/generative-ai').GenerativeModel} model
 */
async function generateContentWithRetry(model, prompt, modelLabel = "gemini") {
  const maxAttempts = Math.min(8, Math.max(1, Number(process.env.GEMINI_MAX_RETRY_ATTEMPTS ?? 4)));

  let lastErr;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const callStartedAt = Date.now();
      console.log(
        `[외부API] Gemini generateContent 시도 ${attempt}/${maxAttempts} model=${modelLabel} promptChars=${prompt.length}`,
      );
      const result = await model.generateContent(prompt);
      console.log(
        `[외부API] Gemini generateContent 성공 model=${modelLabel} (${Date.now() - callStartedAt}ms)`,
      );
      return result;
    } catch (err) {
      lastErr = err;
      const msgBrief = String(err?.message ?? err).slice(0, 240);
      console.warn(
        `[외부API] Gemini generateContent 실패 시도 ${attempt}/${maxAttempts}: ${msgBrief}`,
      );
      if (!isRateLimitError(err) || attempt === maxAttempts) {
        throw err;
      }
      const waitSec = parseRetryDelaySec(lastErr.message ?? "");
      console.warn(`[gemini] 요청 한도(429) — ${waitSec}s 후 재시도 (${attempt}/${maxAttempts})`);
      await new Promise((r) => setTimeout(r, waitSec * 1000));
    }
  }
  throw lastErr;
}

/** 응답에서 JSON 문자열만 추출 */
function extractJsonText(raw) {
  const t = String(raw ?? "").trim();
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) {
    return fence[1].trim();
  }
  return t;
}

function shuffleArray(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * STT 세그먼트 → AI 프롬프트용 (한 줄 = 한 시간 구간 + 그 구간 문장; 임의 분할 아님)
 */
function formatTimedSegmentsForGeminiPrompt(segments) {
  if (!Array.isArray(segments) || segments.length === 0) {
    return "";
  }
  const lines = [];
  for (const s of segments) {
    const a = s && typeof s === "object" ? s : {};
    const st = String(a.start ?? "0:00").trim();
    const en = String(a.end ?? "0:00").trim();
    const tx = String(a.text ?? "").trim();
    if (!tx) {
      continue;
    }
    lines.push(`[${st}–${en}] ${tx}`);
  }
  return lines.join("\n");
}

function normalizeQuestions(parsed, requestedCount) {
  let list = parsed.questions ?? parsed;
  if (!Array.isArray(list)) {
    throw new Error("Gemini 응답에 questions 배열이 없습니다.");
  }

  const out = [];
  for (let i = 0; i < list.length && out.length < requestedCount; i++) {
    const q = list[i];
    if (!q || typeof q.question !== "string") {
      continue;
    }
    let options = Array.isArray(q.options) ? q.options.map(String) : [];
    if (options.length < 4) {
      while (options.length < 4) {
        options.push("(보기 없음)");
      }
    } else if (options.length > 4) {
      options = options.slice(0, 4);
    }

    let correct = Number(q.correctAnswer);
    if (!Number.isInteger(correct) || correct < 0 || correct >= options.length) {
      correct = 0;
    }

    const ts = q.videoTimestamp ?? {};
    const start = typeof ts.start === "string" ? ts.start : "0:00";
    const end = typeof ts.end === "string" ? ts.end : "0:00";

    out.push({
      id: out.length + 1,
      question: q.question.trim(),
      options,
      correctAnswer: correct,
      explanation: String(q.explanation ?? "").trim() || "해설 없음",
      videoTimestamp: { start, end },
    });
  }

  if (out.length === 0) {
    throw new Error("유효한 문제가 한 개도 없습니다. 스크립트가 너무 짧거나 Gemini 응답 형식이 맞지 않습니다.");
  }

  return out;
}

/**
 * 스크립트 기반 객관식 생성 (Gemini API 키)
 * @param {object} params
 */
export async function generateQuizQuestions(params) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("server/.env 에 GEMINI_API_KEY 가 없습니다. (Google AI Studio API 키)");
  }

  // gemini-1.5-flash 등 구 ID는 v1beta에서 제거된 경우가 많음 — ListModels 로 확인
  const modelName = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  const {
    transcript = "",
    segments = [],
    difficulty = "보통",
    count = 10,
    shuffleQuestions = false,
    shuffleOptions = false,
  } = params;

  // segments 가 있으면 **시간 붙은 줄 단위**만 쓴다 (전체 transcript 단독은 타임코드가 없어 임의 구간이 됨)
  const fromSegments = formatTimedSegmentsForGeminiPrompt(segments);
  let transcriptFull = fromSegments.trim();
  if (!transcriptFull) {
    transcriptFull = String(transcript || "").trim();
  }

  if (!transcriptFull) {
    throw new Error("transcript 또는 segments 가 필요합니다.");
  }

  const maxChars = Number(process.env.GEMINI_TRANSCRIPT_MAX_CHARS ?? 120_000);
  if (transcriptFull.length > maxChars) {
    transcriptFull = transcriptFull.slice(0, maxChars) + "\n…(이하 생략)";
  }

  const n = Math.min(50, Math.max(1, Number(count) || 10));
  const diff = ["쉬움", "보통", "어려움"].includes(String(difficulty))
    ? difficulty
    : "보통";

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: modelName,
    generationConfig: {
      temperature: 0.35,
      responseMimeType: "application/json",
    },
  });

  const timedIntro = fromSegments.trim()
    ? `아래 스크립트는 영상 STT 결과입니다. 각 줄은 **[시작–끝] 해당 구간의 대본**입니다. 한 줄은 서버에서 문장 단위(또는 동일 출처의 시간 덩어리)로 묶인 것이며, 임의로 잘라 붙인 것이 아닙니다.\n` +
      `문제 근거가 된 **정확히 그 한 줄**의 대괄호 안 시간을 videoTimestamp.start / videoTimestamp.end 에 **그대로** 넣으세요. 다른 구간으로 바꾸거나 추정하지 마세요.\n\n`
    : `아래는 타임코드가 없는 전체 대본입니다. videoTimestamp 는 근거 문장의 대략적 구간(m:ss), 없으면 "0:00".\n\n`;

  const prompt = `당신은 교육용 퀴즈 출제자입니다. 아래 스크립트만 근거로 객관식 ${n}문제를 만드세요.

${timedIntro}규칙:
- 난이도: ${diff}
- 한 문제당 선지 4개, 정답은 하나
- correctAnswer 는 0~3 정수 (options 배열의 인덱스)
- 스크립트에 없는 내용으로 문제를 만들지 마세요
- 타임코드가 있는 줄만 쓸 경우: videoTimestamp 는 **그 줄의 [시작–끝]과 동일**해야 함

반드시 아래 JSON 형식만 출력하세요:
{
  "questions": [
    {
      "question": "문항",
      "options": ["보기1", "보기2", "보기3", "보기4"],
      "correctAnswer": 0,
      "explanation": "짧은 해설",
      "videoTimestamp": { "start": "0:00", "end": "0:30" }
    }
  ]
}

--- 스크립트 ---
${transcriptFull}
`;

  console.log(
    `[외부API] Gemini 퀴즈 생성 준비 model=${modelName} n=${n} diff=${diff} timedLines=${Boolean(fromSegments.trim())} transcriptChars=${transcriptFull.length}`,
  );

  let text;
  try {
    const result = await generateContentWithRetry(model, prompt, modelName);
    text = result.response.text();
  } catch (err) {
    const msg = err?.message ?? String(err);
    let hint = "";
    if (isRateLimitError(err)) {
      hint =
        " 무료 할당량이 모델별로 제한됩니다. GEMINI_MODEL 을 gemini-2.0-flash-lite 등으로 바꿔 보거나, " +
        "잠시 후 재시도·결제 한도를 확인하세요. https://ai.google.dev/gemini-api/docs/rate-limits";
    }
    if (/404|not found|is not supported for generateContent/i.test(msg)) {
      hint =
        " 모델 ID가 이 API 버전에 없습니다. GEMINI_MODEL 을 gemini-2.5-flash / gemini-2.0-flash-lite 등으로 바꾸거나 " +
        "`GET https://generativelanguage.googleapis.com/v1beta/models?key=...` 로 목록을 확인하세요.";
    }
    throw new Error(`Gemini 호출 실패: ${msg}${hint}`);
  }

  let parsed;
  try {
    parsed = JSON.parse(extractJsonText(text));
  } catch {
    throw new Error("Gemini JSON 파싱 실패. 응답이 올바른 JSON이 아닙니다.");
  }

  let questions = normalizeQuestions(parsed, n);

  if (shuffleOptions) {
    questions = questions.map((q) => {
      const correctText = q.options[q.correctAnswer];
      const shuffled = shuffleArray(q.options);
      const newIdx = shuffled.indexOf(correctText);
      return {
        ...q,
        options: shuffled,
        correctAnswer: newIdx >= 0 ? newIdx : 0,
      };
    });
  }

  if (shuffleQuestions) {
    questions = shuffleArray(questions).map((q, i) => ({ ...q, id: i + 1 }));
  }

  return questions;
}
