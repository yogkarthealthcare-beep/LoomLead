import { Component, ElementRef, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

/**
 * Pattern 1: Search Expand
 * Expands smoothly on focus/click to reveal quick filters, status/match-type pills,
 * tags, and recent queries, and collapses cleanly on Escape or outside blur.
 */
@Component({
  selector: 'app-search-expand',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div
      class="ll-search-expand position-relative"
      [class.expanded]="isExpanded"
      role="search">
      <div class="ll-search-input-shell d-flex align-items-center bg-white border rounded-3 px-2">
        <i class="bi bi-search text-primary me-2 flex-shrink-0" aria-hidden="true"></i>
        <input
          type="text"
          class="form-control border-0 shadow-none bg-transparent px-0"
          style="min-height: 36px;"
          [placeholder]="placeholder"
          [attr.aria-label]="ariaLabel"
          [attr.aria-expanded]="isExpanded"
          [(ngModel)]="query"
          (ngModelChange)="queryChange.emit($event)"
          (focus)="expand()"
          (click)="expand()"
          (keydown.enter)="onEnter()"
          (keydown.escape)="collapse()">
        <button
          *ngIf="query"
          type="button"
          class="btn btn-link btn-sm text-muted p-1 text-decoration-none"
          aria-label="Clear search"
          (click)="clearQuery($event)">
          <i class="bi bi-x-lg"></i>
        </button>
        <span *ngIf="!query && hintBadge" class="badge bg-light text-muted border d-none d-md-inline-block ms-1" style="font-size: 0.68rem;">
          {{ hintBadge }}
        </span>
      </div>

      <!-- Expandable Drawer revealing filters, match types, and recent searches -->
      <div
        *ngIf="isExpanded"
        class="ll-search-drawer card border shadow-lg rounded-3 mt-1 p-3 bg-white"
        role="region"
        aria-label="Quick search filters and recent searches">
        <ng-content></ng-content>

        <div *ngIf="recentQueries.length > 0" class="mt-2 pt-2 border-top">
          <div class="d-flex align-items-center justify-content-between mb-1">
            <span class="text-muted fw-bold text-uppercase" style="font-size: 0.68rem; letter-spacing: 0.04em;">
              <i class="bi bi-clock-history me-1"></i> Recent Searches
            </span>
            <button type="button" class="btn btn-link btn-sm p-0 text-muted text-decoration-none" style="font-size: 0.7rem;" (click)="clearRecents.emit()">
              Clear
            </button>
          </div>
          <div class="d-flex flex-wrap gap-1">
            <button
              *ngFor="let item of recentQueries"
              type="button"
              class="btn btn-outline-secondary btn-sm rounded-pill py-0 px-2"
              style="min-height: 26px; font-size: 0.74rem;"
              (click)="selectRecent(item)">
              {{ item }}
            </button>
          </div>
        </div>

        <div class="d-flex justify-content-end mt-2 pt-1">
          <button type="button" class="btn btn-light btn-sm rounded-pill px-3" (click)="collapse()">
            Close <kbd class="ms-1 bg-white text-muted border" style="font-size: 0.64rem;">Esc</kbd>
          </button>
        </div>
      </div>
    </div>
  `
})
export class SearchExpandComponent {
  @Input() query: string = '';
  @Input() placeholder: string = 'Search leads, keywords, city...';
  @Input() ariaLabel: string = 'Expandable search';
  @Input() hintBadge: string = 'Click for filters';
  @Input() recentQueries: string[] = [];

  @Output() queryChange = new EventEmitter<string>();
  @Output() submitted = new EventEmitter<string>();
  @Output() recentSelected = new EventEmitter<string>();
  @Output() clearRecents = new EventEmitter<void>();
  @Output() expandedChange = new EventEmitter<boolean>();

  isExpanded: boolean = false;

  constructor(private hostRef: ElementRef<HTMLElement>) {}

  expand(): void {
    if (!this.isExpanded) {
      this.isExpanded = true;
      this.expandedChange.emit(true);
    }
  }

  collapse(): void {
    if (this.isExpanded) {
      this.isExpanded = false;
      this.expandedChange.emit(false);
    }
  }

  onEnter(): void {
    this.submitted.emit(this.query);
    this.collapse();
  }

  clearQuery(event: Event): void {
    event.stopPropagation();
    this.query = '';
    this.queryChange.emit('');
  }

  selectRecent(item: string): void {
    this.query = item;
    this.queryChange.emit(item);
    this.recentSelected.emit(item);
    this.collapse();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    if (this.isExpanded && !this.hostRef.nativeElement.contains(event.target as Node)) {
      this.collapse();
    }
  }

  @HostListener('focusout', ['$event'])
  onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    if (this.isExpanded && next && !this.hostRef.nativeElement.contains(next)) {
      this.collapse();
    }
  }
}
