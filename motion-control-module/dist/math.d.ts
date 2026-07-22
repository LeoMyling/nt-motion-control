export declare function clamp(value: number, minimum?: number, maximum?: number): number;
export declare function applyDeadZone(offset: number, deadZone: number): number;
export declare class ExponentialSmoother {
    private readonly timeConstantSeconds;
    private value;
    private lastTimestamp;
    constructor(initialValue: number, timeConstantSeconds: number);
    next(target: number, timestamp: number): number;
    reset(value: number): void;
}
//# sourceMappingURL=math.d.ts.map