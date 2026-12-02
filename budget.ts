export class BudgetScheduler {
  constructor(totalWork = 2_400_000_000, bands = {
    small: 5_000_000,
    medium: 250_000_000,
    large: 650_000_000,
  }) {
    this.unallocated = totalWork;
    this.carry = 0;
    this.active = null;
    this.bands = bands;
  }

  get remaining() {
    return this.unallocated + this.carry;
  }

  start(area) {
    if (this.active !== null) throw new Error('a work budget is already active');
    const base = area <= 900 ? this.bands.small : area <= 2500 ? this.bands.medium : this.bands.large;
    const limit = Math.min(base, this.unallocated + this.carry);
    const carried = Math.min(this.carry, limit);
    const fresh = limit - carried;
    this.unallocated -= fresh;
    this.carry -= carried;
    const meter = { used: 0, limit };
    this.active = meter;
    return meter;
  }

  finish(meter) {
    if (this.active !== meter) throw new Error('work budget finished out of order');
    if (meter.used > meter.limit) throw new Error('work budget was exceeded');
    this.carry += meter.limit - meter.used;
    this.active = null;
  }
}
