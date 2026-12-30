import { Directive, ElementRef, HostListener, Input, NgZone, OnDestroy } from '@angular/core';
import { prefersReducedMotion, supportsFineHover } from './motion-utils';

/**
 * Pattern 6: Magnetic Button
 * Subtle, bounded cursor attraction on primary CTAs.
 * Automatically disabled on touch devices and when prefers-reduced-motion is enabled.
 */
@Directive({
  selector: '[llMagnetic]',
  standalone: true
})
export class MagneticDirective implements OnDestroy {
  @Input('llMagnetic') strength: number | '' = 6;
  private rafId: number | null = null;
  private targetX = 0;
  private targetY = 0;

  constructor(private el: ElementRef<HTMLElement>, private ngZone: NgZone) {
    this.el.nativeElement.style.willChange = 'transform';
  }

  private get isEnabled(): boolean {
    const native = this.el.nativeElement as HTMLButtonElement;
    if (native.disabled) return false;
    return supportsFineHover() && !prefersReducedMotion();
  }

  @HostListener('pointermove', ['$event'])
  onPointerMove(event: PointerEvent): void {
    if (!this.isEnabled) return;
    const rect = this.el.nativeElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const maxPull = typeof this.strength === 'number' ? this.strength : 6;
    const relX = (event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const relY = (event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);

    this.targetX = Math.max(-maxPull, Math.min(maxPull, relX * maxPull));
    this.targetY = Math.max(-maxPull, Math.min(maxPull, relY * maxPull));
    this.scheduleTransform(true);
  }

  @HostListener('pointerleave')
  @HostListener('blur')
  onLeave(): void {
    this.targetX = 0;
    this.targetY = 0;
    this.scheduleTransform(false);
  }

  private scheduleTransform(isTracking: boolean): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.ngZone.runOutsideAngular(() => {
      this.rafId = requestAnimationFrame(() => {
        const node = this.el.nativeElement;
        node.style.transition = isTracking
          ? 'transform 90ms cubic-bezier(0.22, 1, 0.36, 1)'
          : 'transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1)';
        node.style.transform =
          this.targetX === 0 && this.targetY === 0
            ? ''
            : `translate3d(${this.targetX.toFixed(2)}px, ${this.targetY.toFixed(2)}px, 0)`;
      });
    });
  }

  ngOnDestroy(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
  }
}
