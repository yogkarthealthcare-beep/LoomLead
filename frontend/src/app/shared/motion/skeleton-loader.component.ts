import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

/**
 * Pattern 2: Skeleton Handoff
 * Layout-matched skeleton placeholders for tables, lead cards, KPI tiles, and chat lists.
 * Uses GPU-composited transform shimmer and cross-fades cleanly with real content.
 */
@Component({
  selector: 'app-skeleton-loader',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="ll-skeleton-wrap" [attr.aria-label]="ariaLabel" role="status" aria-live="polite">
      <span class="visually-hidden">{{ ariaLabel }}</span>

      <!-- KPI Grid Skeleton -->
      <div *ngIf="variant === 'kpis'" class="row g-3">
        <div *ngFor="let i of items" class="col-xl-3 col-md-6">
          <div class="kpi-card">
            <div class="d-flex justify-content-between align-items-center">
              <div class="flex-grow-1 me-3">
                <div class="ll-skel-bar mb-2" style="width: 55%; height: 11px;"></div>
                <div class="ll-skel-bar mb-2" style="width: 40%; height: 26px;"></div>
                <div class="ll-skel-bar" style="width: 68%; height: 11px;"></div>
              </div>
              <div class="ll-skel-circle" style="width: 44px; height: 44px;"></div>
            </div>
          </div>
        </div>
      </div>

      <!-- Table Rows Skeleton -->
      <div *ngIf="variant === 'table'">
        <div *ngFor="let i of items" class="d-flex align-items-center gap-3 px-3 border-bottom border-light" style="height: 48px;">
          <div class="ll-skel-bar flex-shrink-0" style="width: 16px; height: 16px; border-radius: 4px;"></div>
          <div class="flex-grow-1">
            <div class="ll-skel-bar mb-1" style="width: 38%; height: 13px;"></div>
            <div class="ll-skel-bar" style="width: 24%; height: 10px;"></div>
          </div>
          <div class="ll-skel-bar d-none d-md-block" style="width: 115px; height: 14px;"></div>
          <div class="ll-skel-bar d-none d-lg-block" style="width: 90px; height: 22px; border-radius: 6px;"></div>
          <div class="ll-skel-bar" style="width: 78px; height: 24px; border-radius: 6px;"></div>
          <div class="ll-skel-bar" style="width: 96px; height: 28px; border-radius: 6px;"></div>
        </div>
      </div>

      <!-- Mobile / Grid Cards Skeleton -->
      <div *ngIf="variant === 'cards'" class="p-3">
        <div *ngFor="let i of items" class="mobile-lead-card mb-2">
          <div class="d-flex justify-content-between align-items-start mb-2">
            <div class="flex-grow-1 me-2">
              <div class="ll-skel-bar mb-2" style="width: 62%; height: 15px;"></div>
              <div class="d-flex gap-1">
                <div class="ll-skel-bar" style="width: 76px; height: 18px; border-radius: 99px;"></div>
                <div class="ll-skel-bar" style="width: 64px; height: 18px; border-radius: 99px;"></div>
              </div>
            </div>
            <div class="ll-skel-bar" style="width: 58px; height: 20px; border-radius: 99px;"></div>
          </div>
          <div class="ll-skel-bar mb-2" style="width: 100%; height: 42px; border-radius: 8px;"></div>
          <div class="d-flex gap-2">
            <div class="ll-skel-bar flex-grow-1" style="height: 32px; border-radius: 99px;"></div>
            <div class="ll-skel-bar flex-grow-1" style="height: 32px; border-radius: 99px;"></div>
          </div>
        </div>
      </div>

      <!-- Chat / Logs Skeleton -->
      <div *ngIf="variant === 'list'" class="p-3">
        <div *ngFor="let i of items" class="d-flex align-items-center justify-content-between py-2 border-bottom border-light">
          <div class="flex-grow-1 me-3">
            <div class="ll-skel-bar mb-1" style="width: 48%; height: 13px;"></div>
            <div class="ll-skel-bar" style="width: 72%; height: 10px;"></div>
          </div>
          <div class="ll-skel-bar" style="width: 60px; height: 22px; border-radius: 99px;"></div>
        </div>
      </div>
    </div>
  `
})
export class SkeletonLoaderComponent {
  @Input() variant: 'table' | 'cards' | 'kpis' | 'list' = 'table';
  @Input() count: number = 5;
  @Input() ariaLabel: string = 'Loading content...';

  get items(): number[] {
    return Array.from({ length: Math.max(1, this.count) }, (_, i) => i);
  }
}
