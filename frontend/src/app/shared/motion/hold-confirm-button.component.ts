import { Component, EventEmitter, Input, NgZone, OnDestroy, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { prefersReducedMotion } from './motion-utils';

/**
 * Pattern 9: Hold to Confirm
 * Press-and-hold progress confirmation for destructive actions
 * ("Delete Lead", "Clear Queue", "Reset Campaign", "Remove DND").
 * Supports mouse/touch pointer hold AND keyboard Space/Enter hold.
 */
@Component({
  selector: 'app-hold-confirm-button',
  standalone: true,
  imports: [CommonModule],
  template: `
    <button
      type="button"
      class="ll-hold-btn position-relative overflow-hidden"
      [class]="btnClass"
      [class.holding]="isHolding"
      [class.completed]="justConfirmed"
      [disabled]="disabled"
      [attr.aria-label]="ariaLabel || (idleLabel + ' (press and hold to confirm)')"
      [title]="title || 'Press & hold to confirm'"
      (pointerdown)="startHold($event)"
      (pointerup)="cancelHold()"
      (pointerleave)="cancelHold()"
      (pointercancel)="cancelHold()"
      (keydown)="onKeyDown($event)"
      (keyup)="onKeyUp($event)"
      (blur)="cancelHold()">
      <span
        class="ll-hold-fill"
        aria-hidden="true"
        [style.transform]="'scaleX(' + progress + ')'">
      </span>
      <span class="ll-hold-content position-relative d-inline-flex align-items-center gap-1">
        <i *ngIf="iconClass" [class]="justConfirmed ? 'bi bi-check2-circle' : iconClass"></i>
        <span *ngIf="idleLabel">{{ justConfirmed ? confirmedLabel : (isHolding ? holdLabel : idleLabel) }}</span>
      </span>
    </button>
  `
})
export class HoldConfirmButtonComponent implements OnDestroy {
  @Input() idleLabel: string = '';
  @Input() holdLabel: string = 'Keep holding...';
  @Input() confirmedLabel: string = 'Confirmed';
  @Input() iconClass: string = 'bi bi-trash';
  @Input() btnClass: string = 'btn btn-outline-danger btn-sm rounded-pill';
  @Input() holdDurationMs: number = 850;
  @Input() disabled: boolean = false;
  @Input() ariaLabel: string = '';
  @Input() title: string = '';

  @Output() confirmed = new EventEmitter<void>();

  isHolding: boolean = false;
  justConfirmed: boolean = false;
  progress: number = 0;

  private startTime: number = 0;
  private rafId: number | null = null;
  private confirmTimer: any = null;

  constructor(private ngZone: NgZone) {}

  startHold(event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    if (this.disabled || this.isHolding || this.justConfirmed) return;

    if (prefersReducedMotion()) {
      this.completeConfirm();
      return;
    }

    this.isHolding = true;
    this.progress = 0;
    this.startTime = performance.now();

    this.ngZone.runOutsideAngular(() => {
      const tick = (now: number) => {
        if (!this.isHolding) return;
        const elapsed = now - this.startTime;
        const ratio = Math.min(1, elapsed / Math.max(250, this.holdDurationMs));
        this.ngZone.run(() => {
          this.progress = ratio;
          if (ratio >= 1) {
            this.completeConfirm();
          }
        });
        if (this.isHolding && ratio < 1) {
          this.rafId = requestAnimationFrame(tick);
        }
      };
      this.rafId = requestAnimationFrame(tick);
    });
  }

  cancelHold(): void {
    if (!this.isHolding) return;
    this.isHolding = false;
    this.progress = 0;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  onKeyDown(event: KeyboardEvent): void {
    if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) {
      event.preventDefault();
      this.startHold(event);
    }
  }

  onKeyUp(event: KeyboardEvent): void {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      this.cancelHold();
    }
  }

  private completeConfirm(): void {
    this.isHolding = false;
    this.progress = 1;
    this.justConfirmed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.confirmed.emit();

    if (this.confirmTimer) clearTimeout(this.confirmTimer);
    this.confirmTimer = setTimeout(() => {
      this.justConfirmed = false;
      this.progress = 0;
    }, 900);
  }

  ngOnDestroy(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    if (this.confirmTimer) clearTimeout(this.confirmTimer);
  }
}
