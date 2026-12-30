import { Component, EventEmitter, Input, OnChanges, Output, Pipe, PipeTransform } from '@angular/core';
import { CommonModule } from '@angular/common';

/**
 * Pure pipe that slices any array to the requested page (default 10 records per page),
 * safely clamping out-of-range page numbers when filters/deletes shrink totalItems.
 */
@Pipe({
  name: 'paginate',
  standalone: true,
  pure: true
})
export class PaginatePipe implements PipeTransform {
  transform<T>(items: T[] | null | undefined, page: number = 1, pageSize: number = 10): T[] {
    if (!Array.isArray(items) || items.length === 0) return [];
    const safeSize = Math.max(1, pageSize || 10);
    const totalPages = Math.max(1, Math.ceil(items.length / safeSize));
    const safePage = Math.max(1, Math.min(totalPages, page || 1));
    const start = (safePage - 1) * safeSize;
    return items.slice(start, start + safeSize);
  }
}

/**
 * Reusable compact table pagination footer showing 10 records per page by default.
 */
@Component({
  selector: 'app-table-pagination',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div
      *ngIf="totalItems > 0"
      class="bg-white border-top py-2 px-3 d-flex flex-wrap align-items-center justify-content-between gap-2"
      [class.py-1]="compact">
      <div class="text-muted" style="font-size: 0.78rem;">
        Showing <strong>{{ startIndex }}–{{ endIndex }}</strong> of <strong>{{ totalItems }}</strong> records
      </div>

      <nav *ngIf="totalPages > 1" aria-label="Table pagination">
        <div class="btn-group btn-group-sm" role="group">
          <button
            type="button"
            class="btn btn-outline-secondary"
            [disabled]="safePage <= 1"
            (click)="goTo(safePage - 1)"
            aria-label="Previous page">
            <i class="bi bi-chevron-left"></i> Prev
          </button>

          <ng-container *ngFor="let item of visiblePages">
            <button
              *ngIf="item === -1"
              type="button"
              class="btn btn-outline-secondary disabled"
              tabindex="-1"
              aria-hidden="true">
              &hellip;
            </button>
            <button
              *ngIf="item !== -1"
              type="button"
              class="btn"
              [class.btn-primary]="item === safePage"
              [class.btn-outline-secondary]="item !== safePage"
              [attr.aria-current]="item === safePage ? 'page' : null"
              (click)="goTo(item)">
              {{ item }}
            </button>
          </ng-container>

          <button
            type="button"
            class="btn btn-outline-secondary"
            [disabled]="safePage >= totalPages"
            (click)="goTo(safePage + 1)"
            aria-label="Next page">
            Next <i class="bi bi-chevron-right"></i>
          </button>
        </div>
      </nav>
    </div>
  `
})
export class TablePaginationComponent implements OnChanges {
  @Input() totalItems: number = 0;
  @Input() page: number = 1;
  @Input() pageSize: number = 10;
  @Input() compact: boolean = false;

  @Output() pageChange = new EventEmitter<number>();

  ngOnChanges(): void {
    if (this.page > this.totalPages && this.totalPages >= 1) {
      Promise.resolve().then(() => {
        if (this.page > this.totalPages) {
          this.pageChange.emit(this.totalPages);
        }
      });
    }
  }

  get safeSize(): number {
    return Math.max(1, this.pageSize || 10);
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.totalItems / this.safeSize));
  }

  get safePage(): number {
    return Math.max(1, Math.min(this.totalPages, this.page || 1));
  }

  get startIndex(): number {
    if (this.totalItems === 0) return 0;
    return (this.safePage - 1) * this.safeSize + 1;
  }

  get endIndex(): number {
    return Math.min(this.safePage * this.safeSize, this.totalItems);
  }

  get visiblePages(): number[] {
    const total = this.totalPages;
    const current = this.safePage;
    if (total <= 5) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }

    const pages: number[] = [1];
    const start = Math.max(2, current - 1);
    const end = Math.min(total - 1, current + 1);

    if (start > 2) pages.push(-1);
    for (let p = start; p <= end; p++) pages.push(p);
    if (end < total - 1) pages.push(-1);
    pages.push(total);
    return pages;
  }

  goTo(nextPage: number): void {
    const clamped = Math.max(1, Math.min(this.totalPages, nextPage));
    if (clamped !== this.page) {
      this.pageChange.emit(clamped);
    }
  }
}
