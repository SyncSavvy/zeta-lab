/**
 * Vite ES Module Web Worker for parallel Complex Field computation.
 * Uses zero-copy Transferable ArrayBuffers for high throughput off the main thread.
 */

import type { FunctionId } from "../types/math";
import { evaluateFunctionFast } from "../math/functionRegistry";

export interface FieldWorkerRequest {
  type: "field";
  jobId: number;
  functionId: FunctionId;
  startRow: number;
  endRow: number;
  resX: number;
  resY: number;
  reMin: number;
  reMax: number;
  imMin: number;
  imMax: number;
}

export interface FieldWorkerResponse {
  type: "field";
  jobId: number;
  startRow: number;
  endRow: number;
  reBuf: Float64Array;
  imBuf: Float64Array;
}

self.onmessage = (e: MessageEvent<FieldWorkerRequest>) => {
  const msg = e.data;
  if (msg.type !== "field") return;

  const {
    jobId,
    functionId,
    startRow,
    endRow,
    resX,
    resY,
    reMin,
    reMax,
    imMin,
    imMax,
  } = msg;

  const rows = endRow - startRow;
  const reBuf = new Float64Array(rows * resX);
  const imBuf = new Float64Array(rows * resX);
  const dRe = (reMax - reMin) / resX;
  const dIm = (imMax - imMin) / resY;

  for (let r = 0; r < rows; r++) {
    const j = startRow + r;
    const im = imMax - (j + 0.5) * dIm;
    const rowOffset = r * resX;
    for (let i = 0; i < resX; i++) {
      const re = reMin + (i + 0.5) * dRe;
      const [zr, zi] = evaluateFunctionFast(functionId, re, im);
      reBuf[rowOffset + i] = zr;
      imBuf[rowOffset + i] = zi;
    }
  }

  const resp: FieldWorkerResponse = {
    type: "field",
    jobId,
    startRow,
    endRow,
    reBuf,
    imBuf,
  };
  (self as unknown as Worker).postMessage(resp, [reBuf.buffer, imBuf.buffer]);
};
