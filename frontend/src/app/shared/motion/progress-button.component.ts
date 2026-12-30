import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MagneticDirective } from './magnetic.directive';

export type ProgressButtonState = 'idle' | 'loading' | 'success' | 'error';

/**
 * Pattern 7: Button to Progress
 * Morphs async action buttons ("Search", "Send Batch", "Export CSV", "Save All")
 * into an inline progress bar/spinner and concludes with brief success/error feedback.
 */
@Component({
  selector: 'app-progress-button',
  standalone: true,
  imports: [CommonModule, MagneticDirective],
  template: `
    <button
      type="button"
      [llMagnetic]="magnetic ? 5 : 0"
      [class]="computedBtnClass"
      [disabled]="disabled || state === 'loading'"
      [attr.aria-disabled]="disabled || state === 'loading'"
      [attr.aria-busy]="state === 'loading'"
      [attr.aria-label]="ariaLabel || currentLabel"
      [title]="title || currentLabel"
      (click)="onClick($event)">
      <span class="ll-pb-content">
        <span *ngIf="state === 'loading'" class="spinner-border spinner-border-sm flex-shrink-0" aria-hidden="true"></span>
        <i *ngIf="state === 'idle' && idleIcon" [class]="idleIcon"></i>
        <i *ngIf="state === 'success'" class="bi bi-check-circle-fill ll-pb-pop"></i>
        <i *ngIf="state === 'error'" class="bi bi-exclamation-circle-fill ll-pb-pop"></i>
        <span>{{ currentLabel }}</span>
      </span>
      <span *ngIf="state === 'loading'" class="ll-pb-shimmer" aria-hidden="true"></span>
    </button>
  `
})
export class ProgressButtonComponent {
  @Input() state: ProgressButtonState = 'idle';
  @Input() idleLabel: string = 'Submit';
  @Input() loadingLabel: string = 'Processing...';
  @Input() successLabel: string = 'Done!';
  @Input() errorLabel: string = 'Try Again';
  @Input() idleIcon: string = '';
  @Input() btnClass: string = 'btn btn-gradient-primary btn-sm rounded-pill px-3 fw-semibold';
  @Input() disabled: boolean = false;
  @Input() magnetic: boolean = false;
  @Input() ariaLabel: string = '';
  @Input() title: string = '';

  @Output() action = new EventEmitter<Event>();

  get currentLabel(): string {
    if (this.state === 'loading') return this.loadingLabel;
    if (this.state === 'success') return this.successLabel;
    if (this.state === 'error') return this.errorLabel;
    return this.idleLabel;
  }

  get computedBtnClass(): string {
    const base = `ll-progress-btn ${this.btnClass}`;
    if (this.state === 'success') return `${base} ll-pb-success`;
    if (this.state === 'error') return `${base} ll-pb-error`;
    return base;
  }

  onClick(event: Event): void {
    if (this.disabled || this.state === 'loading') return;
    this.action.emit(event);
  }
}
