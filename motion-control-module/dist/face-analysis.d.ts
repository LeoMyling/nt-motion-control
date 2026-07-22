import type { Landmark } from "./hand-analysis.js";
export type FaceAnalysis = {
    position: {
        x: number;
        y: number;
    };
    /** Approximate normalized yaw derived from nose-to-eye geometry. */
    headYaw: number;
};
export declare function analyzeFace(landmarks: Landmark[], mirrorX?: boolean): FaceAnalysis | null;
//# sourceMappingURL=face-analysis.d.ts.map