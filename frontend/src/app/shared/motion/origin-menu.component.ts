import { Component, ElementRef, HostListener, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

/**
 * Origin Menu
 * Opens cleanly from trigger, clamps horizontally inside viewport on narrow mobile screens,
 * and closes on outside click or Escape key.
 */
@Component({
  selector: 'app-origin-menu',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="ll-origin-menu-root position-relative d-inline-block">
      <button
        type="button"
        [class]="triggerClass"
        [attr.aria-expanded]="isOpen"
        aria-haspopup="menu"
        [attr.aria-label]="ariaLabel"
        [title]="title || ariaLabel"
        (click)="toggle($event)">
        <i *ngIf="iconClass" [class]="iconClass" [class.me-1]="!!label"></i>
        <span *ngIf="label">{{ label }}</span>
        <i *ngIf="showCaret" class="bi bi-chevron-down ms-1 ll-caret" [class.rotated]="isOpen" style="font-size: 0.72rem;"></i>
      </button>

      <div
        *ngIf="isOpen"
        class="ll-origin-dropdown shadow-lg border rounded-3 bg-white p-1"
        [class.ll-origin-left]="effectiveAlign === 'left'"
        [class.ll-origin-right]="effectiveAlign === 'right'"
        [style.min-width]="minWidth"
        role="menu"
        (click)="onMenuClick($event)">
        <ng-content></ng-content>
      </div>
    </div>
  `
})
export class OriginMenuComponent {
  @Input() label: string = '';
  @Input() iconClass: string = 'bi bi-three-dots-vertical';
  @Input() triggerClass: string = 'btn btn-outline-secondary btn-sm';
  @Input() align: 'left' | 'right' = 'right';
  @Input() minWidth: string = '210px';
  @Input() closeOnItemClick: boolean = true;
  @Input() showCaret: boolean = false;
  @Input() ariaLabel: string = 'Open menu';
  @Input() title: string = '';

  isOpen: boolean = false;
  effectiveAlign: 'left' | 'right' = 'right';

  constructor(private hostRef: ElementRef<HTMLElement>) {}

  toggle(event: Event): void {
    event.stopPropagation();
    if (!this.isOpen) {
      this.computeSafeAlignment();
    }
    this.isOpen = !this.isOpen;
  }

  close(): void {
    this.isOpen = false;
  }

  private computeSafeAlignment(): void {
    if (typeof window === 'undefined') {
      this.effectiveAlign = this.align;
      return;
    }
    const rect = this.hostRef.nativeElement.getBoundingClientRect();
    const numericWidth = parseInt(this.minWidth, 10) || 210;
    const fitsLeft = rect.left + numericWidth <= window.innerWidth - 12;
    const fitsRight = rect.right - numericWidth >= 12;

    if (this.align === 'right' && !fitsRight && fitsLeft) {
      this.effectiveAlign = 'left';
    } else if (this.align === 'left' && !fitsLeft && fitsRight) {
      this.effectiveAlign = 'right';
    } else {
      this.effectiveAlign = this.align;
    }
  }

  onMenuClick(event: Event): void {
    const target = event.target as HTMLElement;
    if (this.closeOnItemClick && target.closest('[data-menu-close="true"], .dropdown-item')) {
      this.isOpen = false;
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    if (this.isOpen && !this.hostRef.nativeElement.contains(event.target as Node)) {
      this.isOpen = false;
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.isOpen = false;
  }
}
