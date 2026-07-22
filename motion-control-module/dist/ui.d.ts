import type { MotionControl } from "./MotionControl.js";
export type MotionControlPanel = {
    element: HTMLElement;
    destroy(): void;
};
export declare function mountMotionControlPanel(controller: MotionControl, container?: HTMLElement): MotionControlPanel;
//# sourceMappingURL=ui.d.ts.map