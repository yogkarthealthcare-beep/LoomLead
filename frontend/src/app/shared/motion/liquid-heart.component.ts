import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { prefersReducedMotion } from './motion-utils';

/**
 * Pattern 10: Liquid Heart
 * Springy, liquid-burst animation on favorite/star/priority buttons
 * for bookmarking high-intent leads and keywords.
 */
@Component({
  selector: 'app-liquid-heart',
  standalone: true,
  imports: [CommonModule],
  template: `
    <button
      type="button"
      class="ll-heart-btn"
      [class.active]="active"
      [class.bursting]="isBursting"
      [attr.aria-pressed]="active"
      [attr.aria-label]="ariaLabel"
      [title]="ariaLabel"
      (click)="onToggle($event)">
      <span class="ll-heart-ring" aria-hidden="true"></span>
      <span class="ll-heart-drops" aria-hidden="true">
        <i></i><i></i><i></i><i></i><i></i><i></i>
      </span>
      <i
        class="bi ll-heart-icon"
        [class.bi-heart-fill]="icon === 'heart' && active"
        [class.bi-heart]="icon === 'heart' && !active"
        [class.bi-star-fill]="icon === 'star' && active"
        [class.bi-star]="icon === 'star' && !active">
      </i>
    </button>
  `
})
export class LiquidHeartComponent {
  @Input() active: boolean = false;
  @Input() icon: 'heart' | 'star' = 'heart';
  @Input() ariaLabel: string = 'Bookmark priority item';
  @Output() toggled = new EventEmitter<boolean>();

  isBursting: boolean = false;
  private timer: any = null;

  onToggle(event: Event): void {
    event.stopPropagation();
    const next = !this.active;
    this.toggled.emit(next);

    if (next && !prefersReducedMotion()) {
      this.isBursting = false;
      setTimeout(() => {
        this.isBursting = true;
      }, 0);
      if (this.timer) clearTimeout(this.timer);
      this.timer = setTimeout(() => {
        this.isBursting = false;
      }, 520);
    }
  }
}
