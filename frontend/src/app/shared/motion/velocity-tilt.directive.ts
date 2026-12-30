import { Directive, ElementRef, Input, NgZone, OnDestroy, OnInit } from '@angular/core';
import { prefersReducedMotion } from './motion-utils';

/**
 * Pattern 8: Velocity Tilt
 * Subtle GPU-composited scroll-velocity skew/tilt on KPI cards, lead cards, or floating panels.
 * Smoothly damps back to neutral when scrolling stops and honors prefers-reduced-motion.
 */
@Directive({
  selector: '[llVelocityTilt]',
  standalone: true
})
export class VelocityTiltDirective implements OnInit, OnDestroy {
  @Input('llVelocityTilt') maxDeg: number | '' = 2.1;

  private lastScrollY = 0;
  private lastTime = 0;
  private currentSkew = 0;
  private targetSkew = 0;
  private rafId: number | null = null;
  private decayTimer: any = null;
  private scrollHandler?: () => void;

  constructor(private el: ElementRef<HTMLElement>, private ngZone: NgZone) {}

  ngOnInit(): void {
    if (typeof window === 'undefined' || prefersReducedMotion()) return;
    this.lastScrollY = window.scrollY;
    this.lastTime = performance.now();
    this.el.nativeElement.style.willChange = 'transform';

    this.ngZone.runOutsideAngular(() => {
      this.scrollHandler = () => {
        if (prefersReducedMotion()) return;
        const now = performance.now();
        const dy = window.scrollY - this.lastScrollY;
        const dt = Math.max(16, now - this.lastTime);
        const velocity = dy / dt; // px per ms
        const limit = typeof this.maxDeg === 'number' ? this.maxDeg : 2.1;

        this.targetSkew = Math.max(-limit, Math.min(limit, velocity * 1.35));
        this.lastScrollY = window.scrollY;
        this.lastTime = now;

        this.startLoop();

        if (this.decayTimer) clearTimeout(this.decayTimer);
        this.decayTimer = setTimeout(() => {
          this.targetSkew = 0;
          this.startLoop();
        }, 70);
      };

      window.addEventListener('scroll', this.scrollHandler, { passive: true });
    });
  }

  private startLoop(): void {
    if (this.rafId !== null) return;
    const step = () => {
      this.currentSkew += (this.targetSkew - this.currentSkew) * 0.22;
      if (Math.abs(this.currentSkew) < 0.03 && this.targetSkew === 0) {
        this.currentSkew = 0;
        this.el.nativeElement.style.transform = '';
        this.rafId = null;
        return;
      }
      this.el.nativeElement.style.transform = `perspective(900px) rotateX(${(-this.currentSkew * 0.8).toFixed(2)}deg) skewY(${(this.currentSkew * 0.25).toFixed(2)}deg)`;
      this.rafId = requestAnimationFrame(step);
    };
    this.rafId = requestAnimationFrame(step);
  }

  ngOnDestroy(): void {
    if (this.scrollHandler && typeof window !== 'undefined') {
      window.removeEventListener('scroll', this.scrollHandler);
    }
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    if (this.decayTimer) clearTimeout(this.decayTimer);
  }
}
