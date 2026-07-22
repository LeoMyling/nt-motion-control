const HAVE_METADATA = 1;
const VIDEO_START_TIMEOUT_MS = 8_000;

type MediaDevicesLike = Pick<MediaDevices, "getUserMedia">;

export class CameraSession {
  private stream: MediaStream | null = null;
  private destroyed = false;

  constructor(
    private readonly video: HTMLVideoElement,
    private readonly constraints: MediaTrackConstraints,
    private readonly onEnded: () => void,
    private readonly mediaDevices: MediaDevicesLike = navigator.mediaDevices,
  ) {}

  async start(signal?: AbortSignal) {
    if (this.destroyed) throw new Error("Camera session has been destroyed.");
    if (!this.mediaDevices?.getUserMedia) {
      throw new Error("Webcam access is unavailable in this browser.");
    }

    const stream = await this.mediaDevices.getUserMedia({
      audio: false,
      video: this.constraints,
    });
    if (signal?.aborted || this.destroyed) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }

    this.stream = stream;
    stream.addEventListener("inactive", this.handleEnded);
    stream.getVideoTracks().forEach((track) =>
      track.addEventListener("ended", this.handleEnded),
    );
    this.video.srcObject = stream;
    await this.waitForMetadata(signal);
    await this.waitForPlayback(signal);
  }

  stop() {
    const stream = this.stream;
    this.stream = null;
    if (stream) {
      stream.removeEventListener("inactive", this.handleEnded);
      stream.getVideoTracks().forEach((track) =>
        track.removeEventListener("ended", this.handleEnded),
      );
      stream.getTracks().forEach((track) => track.stop());
    }
    this.video.srcObject = null;
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.stop();
  }

  private handleEnded = () => this.onEnded();

  private waitForMetadata(signal?: AbortSignal) {
    if (this.video.readyState >= HAVE_METADATA) return Promise.resolve();

    return new Promise<void>((resolve, reject) => {
      const timeout = globalThis.setTimeout(() => {
        cleanup();
        reject(new Error("Video metadata timed out."));
      }, VIDEO_START_TIMEOUT_MS);
      const loaded = () => {
        cleanup();
        resolve();
      };
      const failed = () => {
        cleanup();
        reject(new Error("Video metadata could not load."));
      };
      const aborted = () => {
        cleanup();
        reject(new DOMException("Camera startup was cancelled.", "AbortError"));
      };
      const cleanup = () => {
        globalThis.clearTimeout(timeout);
        this.video.removeEventListener("loadedmetadata", loaded);
        this.video.removeEventListener("error", failed);
        signal?.removeEventListener("abort", aborted);
      };

      this.video.addEventListener("loadedmetadata", loaded, { once: true });
      this.video.addEventListener("error", failed, { once: true });
      signal?.addEventListener("abort", aborted, { once: true });
      if (signal?.aborted) aborted();
    });
  }

  private waitForPlayback(signal?: AbortSignal) {
    return new Promise<void>((resolve, reject) => {
      let settled = false;
      const finish = (callback: () => void) => {
        if (settled) return;
        settled = true;
        cleanup();
        callback();
      };
      const timeout = globalThis.setTimeout(() => {
        finish(() => reject(new Error("Video playback timed out.")));
      }, VIDEO_START_TIMEOUT_MS);
      const aborted = () => {
        finish(() =>
          reject(new DOMException("Camera startup was cancelled.", "AbortError")),
        );
      };
      const cleanup = () => {
        globalThis.clearTimeout(timeout);
        signal?.removeEventListener("abort", aborted);
      };

      signal?.addEventListener("abort", aborted, { once: true });
      if (signal?.aborted) {
        aborted();
        return;
      }
      try {
        void this.video.play().then(
          () => finish(resolve),
          (error) => finish(() => reject(error)),
        );
      } catch (error) {
        finish(() => reject(error));
      }
    });
  }
}
