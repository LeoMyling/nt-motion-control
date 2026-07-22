type MediaDevicesLike = Pick<MediaDevices, "getUserMedia">;
export declare class CameraSession {
    private readonly video;
    private readonly constraints;
    private readonly onEnded;
    private readonly mediaDevices;
    private stream;
    private destroyed;
    constructor(video: HTMLVideoElement, constraints: MediaTrackConstraints, onEnded: () => void, mediaDevices?: MediaDevicesLike);
    start(signal?: AbortSignal): Promise<void>;
    stop(): void;
    destroy(): void;
    private handleEnded;
    private waitForMetadata;
    private waitForPlayback;
}
export {};
//# sourceMappingURL=camera.d.ts.map