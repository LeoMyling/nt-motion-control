import type { MotionControl } from "./MotionControl.js";
import type { MotionControlMode } from "./types.js";

export type MotionControlPanel = {
  element: HTMLElement;
  destroy(): void;
};

export function mountMotionControlPanel(
  controller: MotionControl,
  container: HTMLElement = document.body,
): MotionControlPanel {
  const panel = document.createElement("div");
  panel.className = "motion-control-panel";
  panel.setAttribute("aria-label", "Camera motion control");

  const group = document.createElement("div");
  group.className = "motion-control-panel__modes";
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", "Camera control mode");

  const buttons = new Map<MotionControlMode, HTMLButtonElement>();
  for (const mode of ["hand", "face", "off"] as const) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "motion-control-panel__button";
    button.dataset.motionControlMode = mode;
    button.textContent = mode[0].toUpperCase() + mode.slice(1);
    button.addEventListener("click", () => {
      if (mode === "hand") void controller.startHandMode().catch(() => undefined);
      else if (mode === "face") void controller.startFaceMode().catch(() => undefined);
      else controller.stop();
    });
    buttons.set(mode, button);
    group.append(button);
  }

  const status = document.createElement("span");
  status.className = "motion-control-panel__status";
  status.setAttribute("aria-live", "polite");
  panel.append(group, status);
  container.append(panel);

  const removeUpdate = controller.onUpdate(({ mode }) => {
    for (const [candidate, button] of buttons) {
      button.setAttribute("aria-pressed", String(candidate === mode));
    }
  });
  const removeStatus = controller.onStatus((next) => {
    status.textContent = next.message;
  });

  return {
    element: panel,
    destroy() {
      removeUpdate();
      removeStatus();
      panel.remove();
    },
  };
}
