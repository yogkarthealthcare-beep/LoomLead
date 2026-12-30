import { Directive, ElementRef, HostListener, OnDestroy } from '@angular/core';
import { prefersReducedMotion } from './motion-utils';

/**
 * Pattern 4: Toggle Squash
 * Springy squash-and-stretch feedback on switches, checkboxes, and mode toggles.
 */
@Directive({
  selector: '[llToggleSquash]',
  standalone: true
})
export class ToggleSquashDirective implements OnDestroy {
  private timer: any = null;

  constructor(private el: ElementRef<HTMLElement>) {}

  @HostListener('change')
  @HostListener('click')
  triggerSquash(): void {
    if (prefersReducedMotion()) return;
    const node = this.el.nativeElement;
    node.classList.remove('ll-squash-anim');
    // Force reflow cleanly only on user-triggered toggle
    void node.offsetWidth;
    node.classList.add('ll-squash-anim');
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => node.classList.remove('ll-squash-anim'), 340);
  }

  ngOnDestroy(): void {
    if (this.timer) clearTimeout(this.timer);
  }
}
