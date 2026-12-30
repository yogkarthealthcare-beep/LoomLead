import { Component, ElementRef, HostListener, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

/**
 * Pattern 5: Origin-Aware Menu
 * Row action menus, bulk-action dropdowns, sort menus, and column settings
 * that animate cleanly from their exact trigger button origin.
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
        <i *ngIf="showCaret" class="bi bi-chevron-down ms-1 ll-caret" [class.rotated]="isOpen" style="font-size: 0.68rem;"></i>
      </button>

      <div
        *ngIf="isOpen"
        class="ll-origin-dropdown shadow-lg border rounded-3 bg-white p-1"
        [class.ll-origin-left]="align === 'left'"
        [class.ll-origin-right]="align === 'right'"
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
  @Input() triggerClass: string = 'btn btn-outline-secondary btn-sm rounded-pill';
  @Input() align: 'left' | 'right' = 'right';
  @Input() minWidth: string = '210px';
  @Input() closeOnItemClick: boolean = true;
  @Input() showCaret: boolean = false;
  @Input() ariaLabel: string = 'Open menu';
  @Input() title: string = '';

  isOpen: boolean = false;

  constructor(private hostRef: ElementRef<HTMLElement>) {}

  toggle(event: Event): void {
    event.stopPropagation();
    this.isOpen = !this.isOpen;
  }

  close(): void {
    this.isOpen = false;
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
