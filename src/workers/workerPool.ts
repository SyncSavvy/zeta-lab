/**
 * Managed Web Worker Pool with monotonic job cancellation, progressive rendering support,
 * progress reporting, and clean disposal.
 */

import type { ComplexViewport, FunctionId } from "../types/math";
import type { ComplexFieldGrid } from "../math/domainColoring";
import type {
  FieldWorkerRequest,
  FieldWorkerResponse,
} from "./complexField.worker";

export class ComplexWorkerPool {
  private workers: Worker[] = [];
  private activeJobId = 0;
  private disposed = false;
  public readonly workerCount: number;

  constructor(maxWorkers?: number) {
    const hw = typeof navigator !== "undefined" ? navigator.hardwareConcurrency || 4 : 4;
    this.workerCount = Math.min(Math.max(maxWorkers ?? hw, 2), 8);
    for (let i = 0; i < this.workerCount; i++) {
      this.workers.push(
        new Worker(new URL("./complexField.worker.ts", import.meta.url), {
          type: "module",
        })
      );
    }
  }

  /** Invalidates any in-flight jobs so stale frames are immediately discarded. */
  public cancelActive(): void {
    this.activeJobId++;
  }

  public computeField(
    params: {
      functionId: FunctionId;
      viewport: ComplexViewport;
      resX: number;
      resY: number;
      isPreview?: boolean;
    },
    onProgress?: (pct: number) => void
  ): Promise<{ field: ComplexFieldGrid; elapsedMs: number; workersUsed: number } | null> {
    if (this.disposed) return Promise.resolve(null);
    const jobId = ++this.activeJobId;
    const { functionId, viewport, resX, resY, isPreview } = params;
    const tStart = performance.now();

    const reArr = new Float64Array(resX * resY);
    const imArr = new Float64Array(resX * resY);

    const numWorkers = isPreview ? Math.min(2, this.workers.length) : this.workers.length;
    const rowsPerWorker = Math.ceil(resY / numWorkers);
    let completedRows = 0;

    return new Promise((resolve) => {
      let dispatched = 0;
      for (let w = 0; w < numWorkers; w++) {
        const startRow = w * rowsPerWorker;
        const endRow = Math.min(resY, startRow + rowsPerWorker);
        if (startRow >= endRow) continue;
        dispatched++;
        const worker = this.workers[w];

        const handleMessage = (e: MessageEvent<FieldWorkerResponse>) => {
          if (e.data.type !== "field" || e.data.jobId !== jobId) return;
          worker.removeEventListener("message", handleMessage);
          if (this.activeJobId !== jobId) {
            resolve(null);
            return;
          }
          const { startRow: sr, endRow: er, reBuf, imBuf } = e.data;
          reArr.set(reBuf, sr * resX);
          imArr.set(imBuf, sr * resX);
          completedRows += er - sr;
          onProgress?.(Math.min(100, Math.round((completedRows / resY) * 100)));

          if (completedRows >= resY) {
            resolve({
              field: {
                resX,
                resY,
                reMin: viewport.reMin,
                reMax: viewport.reMax,
                imMin: viewport.imMin,
                imMax: viewport.imMax,
                re: reArr,
                im: imArr,
              },
              elapsedMs: performance.now() - tStart,
              workersUsed: dispatched,
            });
          }
        };

        worker.addEventListener("message", handleMessage);
        const req: FieldWorkerRequest = {
          type: "field",
          jobId,
          functionId,
          startRow,
          endRow,
          resX,
          resY,
          reMin: viewport.reMin,
          reMax: viewport.reMax,
          imMin: viewport.imMin,
          imMax: viewport.imMax,
        };
        worker.postMessage(req);
      }

      if (dispatched === 0) resolve(null);
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.activeJobId++;
    for (const w of this.workers) {
      w.terminate();
    }
    this.workers = [];
  }
}
