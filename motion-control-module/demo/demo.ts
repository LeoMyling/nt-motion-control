import { MotionControl, mountMotionControlPanel } from "../src/index";
import "../styles/motion-control.css";
import "./demo.css";
import { connectCssTransform } from "./adapters";

const video = document.querySelector<HTMLVideoElement>("[data-demo-video]")!;
const panelHost = document.querySelector<HTMLElement>("[data-mode-panel]")!;
const object = document.querySelector<HTMLElement>("[data-object]")!;
const mode = document.querySelector<HTMLElement>("[data-mode]")!;
const detected = document.querySelector<HTMLElement>("[data-detected]")!;
const position = document.querySelector<HTMLElement>("[data-position]")!;
const yaw = document.querySelector<HTMLElement>("[data-yaw]")!;
const pinch = document.querySelector<HTMLElement>("[data-pinch]")!;
const delta = document.querySelector<HTMLElement>("[data-delta]")!;

const controller = new MotionControl({
  video,
  // Vite serves this module's copied assets from the demo root.
  assetBaseUrl: ".",
});
const panel = mountMotionControlPanel(controller, panelHost);
const disconnectCss = connectCssTransform(controller, object);

controller.onUpdate((update) => {
  mode.textContent = update.mode;
  detected.textContent = String(update.handDetected || update.faceDetected);
  position.textContent = `${update.x.toFixed(2)} / ${update.y.toFixed(2)}`;
  yaw.textContent = update.headYaw?.toFixed(2) ?? "—";
  pinch.textContent = String(update.pinch);
  delta.textContent = update.horizontalDragDelta.toFixed(3);
});

window.addEventListener(
  "pagehide",
  () => {
    disconnectCss();
    panel.destroy();
    controller.destroy();
  },
  { once: true },
);
