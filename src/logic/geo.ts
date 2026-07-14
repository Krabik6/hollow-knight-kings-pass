export class GeoState {
  carried = 0;
  shadeGeo = 0;
  shadeAlive = false;

  collect(n: number) { this.carried += n; }

  onDeath() {
    this.shadeGeo = this.carried; // old shade's geo (if any) is overwritten = lost forever
    this.carried = 0;
    this.shadeAlive = true;
  }

  onShadeKilled(): number {
    const g = this.shadeGeo;
    this.shadeGeo = 0;
    this.shadeAlive = false;
    return g;
  }
}
