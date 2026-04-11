import path from "path";
import { fileURLToPath } from "url";

/** server/ 디렉터리 (이 파일은 server/src/paths.js) */
const serverPackageDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** 리포지토리 루트 (예: /opt/education_solution 또는 /education_solution) */
const repositoryRootDir = path.resolve(serverPackageDir, "..");

/**
 * 예제 MP4 디렉터리 — `education_solution/examples/war.mp4` 등
 * 배포 경로가 다르면 EXAMPLES_DIR 환경변수로 지정 (절대 경로)
 */
export const EXAMPLES_DIR = process.env.EXAMPLES_DIR
  ? path.resolve(process.env.EXAMPLES_DIR)
  : path.join(repositoryRootDir, "examples");
