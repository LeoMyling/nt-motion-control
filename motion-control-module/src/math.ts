export function clamp(value: number, minimum = 0, maximum = 1) {
  return Math.min(maximum, Math.max(minimum, value));
}

export function applyDeadZone(offset: number, deadZone: number) {
  if (Math.abs(offset) <= deadZone) return 0;
  return offset - Math.sign(offset) * deadZone;
}

export class ExponentialSmoother {
  private value: number;
  private lastTimestamp = 0;

  constructor(
    initialValue: number,
    private readonly timeConstantSeconds: number,
  ) {
    this.value = initialValue;
  }

  next(target: number, timestamp: number) {
    const seconds = this.lastTimestamp
      ? Math.min(Math.max((timestamp - this.lastTimestamp) / 1_000, 0), 0.1)
      : 0.016;
    this.lastTimestamp = timestamp;
    const blend = 1 - Math.exp(-seconds / this.timeConstantSeconds);
    this.value += (target - this.value) * blend;
    return this.value;
  }

  reset(value: number) {
    this.value = value;
    this.lastTimestamp = 0;
  }
}
