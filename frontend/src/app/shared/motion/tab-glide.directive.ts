import { AfterViewInit, Directive, ElementRef, HostListener, NgZone, OnDestroy } from '@angular/core';
import { prefersReducedMotion } from './motion-utils';

/**
 * Pattern 3: Tab Pill Glide
 * Renders and smoothly glides a shared pill indicator behind the active tab/filter pill
 * using GPU-composited transform & opacity.
 */
@Directive({
  selector: '[llTabGlide]',
  standalone: true
})
export class TabGlideDirective implements AfterViewInit, OnDestroy {
  private pillEl?: HTMLElement;
  private observer?: MutationObserver;
  private resizeObserver?: ResizeObserver;
  private rafId: number | null = null;

  constructor(private el: ElementRef<HTMLElement>, private ngZone: NgZone) {}

  ngAfterViewInit(): void {
    const container = this.el.nativeElement;
    container.classList.add('ll-tab-glide-container');

    const pill = document.createElement('span');
    pill.className = 'll-tab-glide-indicator';
    pill.setAttribute('aria-hidden', 'true');
    container.prepend(pill);
    this.pillEl = pill;

    this.scheduleUpdate(true);

    this.ngZone.runOutsideAngular(() => {
      this.observer = new MutationObserver(() => this.scheduleUpdate(false));
      this.observer.observe(container, {
        attributes: true,
        attributeFilter: ['class', 'aria-selected'],
        subtree: true,
        childList: true
      });

      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver(() => this.scheduleUpdate(true));
        this.resizeObserver.observe(container);
      }
    });
  }

  @HostListener('click')
  onClick(): void {
    this.scheduleUpdate(false);
  }

  private scheduleUpdate(instant: boolean): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.ngZone.runOutsideAngular(() => {
      this.rafId = requestAnimationFrame(() => this.positionPill(instant));
    });
  }

  private positionPill(instant: boolean): void {
    if (!this.pillEl) return;
    const container = this.el.nativeElement;
    const active = container.querySelector<HTMLElement>('.active, [aria-selected="true"]');

    if (!active) {
      this.pillEl.style.opacity = '0';
      return;
    }

    const disableTransition = instant || prefersReducedMotion();
    this.pillEl.style.transition = disableTransition
      ? 'none'
      : 'transform 260ms cubic-bezier(0.34, 1.4, 0.64, 1), width 260ms cubic-bezier(0.34, 1.4, 0.64, 1), height 220ms ease, opacity 140ms ease';

    const left = active.offsetLeft;
    const top = active.offsetTop;
    const width = active.offsetWidth;
    const height = active.offsetHeight;

    this.pillEl.style.width = `${width}px`;
    this.pillEl.style.height = `${height}px`;
    this.pillEl.style.transform = `translate3d(${left}px, ${top}px, 0)`;
    this.pillEl.style.opacity = '1';
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    this.resizeObserver?.disconnect();
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.pillEl?.remove();
  }
}
