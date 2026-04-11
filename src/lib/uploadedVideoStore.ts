/**
 * 업로드 원본 영상·스크립트를 브라우저 IndexedDB에 보관 (탭·브라우저 재시작 후에도 유지)
 */
import type { TranscriptSegment, Video } from "@/lib/mockData";
import { formatLocalDateYmd } from "@/lib/utils";

const DB_NAME = "education-solution-uploads";
const STORE_NAME = "videos";
const DB_VERSION = 1;

/** 같은 탭에서 업로드/삭제 후 목록 즉시 갱신용 */
export const LIBRARY_UPLOADS_CHANGED_EVENT = "education-solution:library-uploads-changed";

export function notifyLibraryUploadsChanged(): void {
  window.dispatchEvent(new CustomEvent(LIBRARY_UPLOADS_CHANGED_EVENT));
}

function clearSessionTranscriptCache(videoId: string): void {
  try {
    sessionStorage.removeItem(`transcript:${videoId}`);
  } catch {
    /* private 모드 등 */
  }
}

export type UploadedVideoRecord = {
  videoId: string;
  blob: Blob;
  mimeType: string;
};

/** DB 행 (이전 버전 호환: title·savedAtMs·transcriptJson 없을 수 있음) */
export type UploadedVideoDbRow = UploadedVideoRecord & {
  title?: string;
  savedAtMs?: number;
  /** 로컬 기준 처리 완료일 YYYY-MM-DD (저장 시점·오늘 날짜 기록) */
  completedDateYmd?: string;
  /** TranscriptLocationState 직렬화 (segments, transcript, title) */
  transcriptJson?: string;
};

export type SaveUploadedVideoPayload = {
  videoId: string;
  blob: Blob;
  mimeType: string;
  /** 카드 제목·스크립트 제목 */
  title: string;
  transcriptPayload?: {
    segments: TranscriptSegment[];
    transcript: string;
    title: string;
  };
};

export type TranscriptPayloadFromStore = {
  segments?: TranscriptSegment[];
  transcript?: string;
  title?: string;
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () => {
      reject(request.error ?? new Error("IndexedDB 열기 실패"));
    };
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "videoId" });
      }
    };
    request.onsuccess = () => resolve(request.result);
  });
}

/**
 * 업로드 완료 시 blob + 스크립트까지 한 번에 저장 (sessionStorage 없어도 복구 가능)
 */
export async function saveUploadedVideo(payload: SaveUploadedVideoPayload): Promise<void> {
  const { videoId, blob, mimeType, title, transcriptPayload } = payload;
  const db = await openDb();
  const savedAtMs = Date.now();
  const completedDateYmd = formatLocalDateYmd(savedAtMs);
  const transcriptJson =
    transcriptPayload != null ? JSON.stringify(transcriptPayload) : undefined;

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB 저장 실패"));
    tx.objectStore(STORE_NAME).put({
      videoId,
      blob,
      mimeType: mimeType || blob.type || "video/mp4",
      title: title.trim() || "업로드 영상",
      savedAtMs,
      completedDateYmd,
      transcriptJson,
    } satisfies UploadedVideoDbRow);
  });
}

export async function getUploadedVideoRecord(
  videoId: string,
): Promise<{ blob: Blob; mimeType: string } | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const request = tx.objectStore(STORE_NAME).get(videoId);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB 조회 실패"));
    request.onsuccess = () => {
      const row = request.result as UploadedVideoDbRow | undefined;
      if (!row?.blob) {
        resolve(null);
        return;
      }
      resolve({
        blob: row.blob,
        mimeType: row.mimeType || "video/mp4",
      });
    };
  });
}

/** 로컬 업로드 1건 삭제 (IndexedDB + sessionStorage 캐시) */
export async function deleteUploadedVideo(videoId: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.oncomplete = () => {
      clearSessionTranscriptCache(videoId);
      notifyLibraryUploadsChanged();
      resolve();
    };
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB 삭제 실패"));
    tx.objectStore(STORE_NAME).delete(videoId);
  });
}

/** IndexedDB에만 있는 스크립트 (브라우저 재실행 후 sessionStorage 대체) */
export async function loadPersistedTranscriptPayload(
  videoId: string,
): Promise<TranscriptPayloadFromStore | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const request = tx.objectStore(STORE_NAME).get(videoId);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB 조회 실패"));
    request.onsuccess = () => {
      const row = request.result as UploadedVideoDbRow | undefined;
      const raw = row?.transcriptJson;
      if (!raw || typeof raw !== "string") {
        resolve(null);
        return;
      }
      try {
        const parsed = JSON.parse(raw) as TranscriptPayloadFromStore;
        resolve(parsed && typeof parsed === "object" ? parsed : null);
      } catch {
        resolve(null);
      }
    };
  });
}

export type LibraryUploadItem = {
  video: Video;
  blob: Blob;
};

/**
 * 메인 라이브러리용: 저장된 업로드 목록 (최신순)
 */
export async function listUploadedVideosForLibrary(): Promise<LibraryUploadItem[]> {
  const db = await openDb();
  const rows: UploadedVideoDbRow[] = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onerror = () => reject(req.error ?? new Error("IndexedDB 목록 조회 실패"));
    req.onsuccess = () => resolve((req.result as UploadedVideoDbRow[]) ?? []);
  });

  const withBlob = rows.filter((r) => r?.videoId && r.blob);
  withBlob.sort((a, b) => (b.savedAtMs ?? 0) - (a.savedAtMs ?? 0));

  return withBlob.map((row) => ({
    video: {
      id: row.videoId,
      title: (row.title?.trim() || "업로드 영상") as string,
      date:
        (row.completedDateYmd?.trim() ||
          formatLocalDateYmd(row.savedAtMs)) ||
        "—",
      status: "처리 완료" as const,
      isLocalUpload: true,
    },
    blob: row.blob,
  }));
}
