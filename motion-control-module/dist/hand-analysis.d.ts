export type Landmark = {
    x: number;
    y: number;
    z?: number;
};
export type HandAnalysis = {
    isPinching: boolean;
    pinchRatio: number;
    position: {
        x: number;
        y: number;
    };
};
export type AnalyzeHandOptions = {
    videoWidth: number;
    videoHeight: number;
    wasPinching?: boolean;
    mirrorX?: boolean;
    pinchActivationThreshold?: number;
    pinchReleaseThreshold?: number;
};
export declare const DEFAULT_PINCH_ACTIVATION_THRESHOLD = 0.28;
export declare const DEFAULT_PINCH_RELEASE_THRESHOLD = 0.38;
export declare function analyzeHand(landmarks: Landmark[], { videoWidth, videoHeight, wasPinching, mirrorX, pinchActivationThreshold, pinchReleaseThreshold, }: AnalyzeHandOptions): HandAnalysis | null;
//# sourceMappingURL=hand-analysis.d.ts.map