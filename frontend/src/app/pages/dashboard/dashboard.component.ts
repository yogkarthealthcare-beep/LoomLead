import { Component, OnInit, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { CrmService, TaskItem, Lead } from '../../services/crm.service';
import { ExtensionGuideService } from '../../services/extension-guide.service';
import {
  MagneticDirective,
  SkeletonLoaderComponent,
  TabGlideDirective,
  ToggleSquashDirective,
  VelocityTiltDirective
} from '../../shared/motion';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MagneticDirective,
    SkeletonLoaderComponent,
    TabGlideDirective,
    ToggleSquashDirective,
    VelocityTiltDirective
  ],
  templateUrl: './dashboard.component.html'
})
export class DashboardComponent implements OnInit, AfterViewInit {
  tasksToday: TaskItem[] = [];
  selectedPeriod: string = 'Last 30 Days';
  isLoadingDashboard: boolean = true;
  dashboardError: string = '';

  totalLeads: number = 0;
  callsToday: number = 0;
  wonDeals: number = 0;
  wonRevenue: number = 0;
  pipelineRevenue: number = 0;
  conversionRate: number = 0;
  hasSourceChartData: boolean = false;

  private leadsList: Lead[] = [];

  constructor(
    private crmService: CrmService,
    private extensionGuide: ExtensionGuideService
  ) {}

  downloadWhatsappExtension(): void {
    this.extensionGuide.openGuideAndDownload(true);
  }

  openInstallGuideOnly(): void {
    this.extensionGuide.openGuideAndDownload(false);
  }

  ngOnInit(): void {
    this.loadDashboardData();
  }

  loadDashboardData(): void {
    this.isLoadingDashboard = true;
    this.dashboardError = '';

    this.crmService.getLeads().subscribe({
      next: (leads) => {
        this.leadsList = leads;
        this.totalLeads = leads.length;
        const won = leads.filter(l => l.status === 'Won');
        this.wonDeals = won.length;
        this.wonRevenue = won.reduce((sum, l) => sum + (l.budget_value || 0), 0);
        this.pipelineRevenue = leads.filter(l => l.status !== 'Won' && l.status !== 'Lost').reduce((sum, l) => sum + (l.budget_value || 0), 0);
        this.conversionRate = this.totalLeads > 0 ? Math.round((this.wonDeals / this.totalLeads) * 100) : 0;
        this.isLoadingDashboard = false;
        setTimeout(() => this.initCharts(), 40);
      },
      error: () => {
        this.isLoadingDashboard = false;
        this.dashboardError = 'Unable to load dashboard metrics. Please try refreshing.';
      }
    });

    this.crmService.getTasks().subscribe(tasks => {
      this.tasksToday = tasks;
    });
  }

  ngAfterViewInit(): void {
    this.initCharts();
  }

  toggleTask(t: TaskItem): void {
    t.status = t.status === 'Completed' ? 'Pending' : 'Completed';
  }

  initCharts(): void {
    const Chart = (window as any).Chart;
    if (!Chart) return;

    // 1. Leads by Source (Doughnut) — covers ALL sources (Google Maps, Excel / CSV, WhatsApp Bot, Manual, Website/Referral)
    const sourceCtx = document.getElementById('sourceChart') as HTMLCanvasElement;
    if (sourceCtx) {
      const oldChart = Chart.getChart(sourceCtx);
      if (oldChart) oldChart.destroy();

      let gmapsCount = 0;
      let excelCount = 0;
      let waCount = 0;
      let manualCount = 0;
      let webRefCount = 0;

      for (const l of this.leadsList) {
        const src = (l.source || '').toLowerCase();
        if (src.includes('google')) gmapsCount++;
        else if (src.includes('excel') || src.includes('csv')) excelCount++;
        else if (src.includes('whatsapp')) waCount++;
        else if (src.includes('website') || src.includes('direct') || src.includes('referral')) webRefCount++;
        else manualCount++;
      }

      const rawSeries = [
        { label: 'Google Maps', count: gmapsCount, color: '#4f46e5' },
        { label: 'Excel / CSV', count: excelCount, color: '#10b981' },
        { label: 'WhatsApp Bot', count: waCount, color: '#16a34a' },
        { label: 'Manual Entry', count: manualCount, color: '#f59e0b' },
        { label: 'Web / Referral', count: webRefCount, color: '#3b82f6' }
      ].filter(item => item.count > 0);

      this.hasSourceChartData = rawSeries.length > 0;

      if (this.hasSourceChartData) {
        new Chart(sourceCtx, {
          type: 'doughnut',
          data: {
            labels: rawSeries.map(s => s.label),
            datasets: [{
              data: rawSeries.map(s => s.count),
              backgroundColor: rawSeries.map(s => s.color),
              borderWidth: 2,
              borderColor: '#ffffff'
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '62%',
            layout: { padding: { top: 4, bottom: 4, left: 4, right: 4 } },
            plugins: {
              legend: {
                position: 'bottom',
                labels: { boxWidth: 10, padding: 10, font: { size: 11 } }
              }
            }
          }
        });
      }
    }

    // 2. Monthly Revenue Trend (Spline Line Chart) — clamp Y-axis cleanly to [0, 100+] when 0
    const trendCtx = document.getElementById('trendChart') as HTMLCanvasElement;
    if (trendCtx) {
      const oldTrend = Chart.getChart(trendCtx);
      if (oldTrend) oldTrend.destroy();

      const hasRevenue = this.wonRevenue > 0;
      const suggestedTop = hasRevenue ? Math.ceil(this.wonRevenue * 1.2) : 100;

      new Chart(trendCtx, {
        type: 'line',
        data: {
          labels: ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'],
          datasets: [{
            label: 'Won Revenue (₹)',
            data: [0, 0, 0, 0, 0, this.wonRevenue],
            borderColor: '#2563eb',
            backgroundColor: 'rgba(37, 99, 235, 0.08)',
            fill: true,
            tension: 0.3,
            pointRadius: 3
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          layout: { padding: { top: 8, bottom: 6, left: 4, right: 10 } },
          plugins: { legend: { display: false } },
          scales: {
            y: {
              min: 0,
              suggestedMax: suggestedTop,
              beginAtZero: true,
              grid: { color: '#f1f5f9' },
              ticks: {
                precision: 0,
                font: { size: 11 },
                callback: (v: any) => '₹' + Number(v).toLocaleString('en-IN')
              }
            },
            x: {
              grid: { display: false },
              ticks: { font: { size: 11 } }
            }
          }
        }
      });
    }

    // 3. Pipeline Funnel (Bar) — padded & multiline labels so "Proposal Sent" / "Won Deals" never clip
    const funnelCtx = document.getElementById('funnelChart') as HTMLCanvasElement;
    if (funnelCtx) {
      const oldFunnel = Chart.getChart(funnelCtx);
      if (oldFunnel) oldFunnel.destroy();

      const newCount = this.leadsList.filter(l => l.status === 'New').length;
      const contactedCount = this.leadsList.filter(l => l.status === 'Contacted').length;
      const proposalCount = this.leadsList.filter(l => l.status === 'Proposal' || l.status === 'Qualified').length;
      const wonCount = this.leadsList.filter(l => l.status === 'Won').length;

      new Chart(funnelCtx, {
        type: 'bar',
        data: {
          labels: ['New', 'Contacted', ['Proposal', 'Sent'], ['Won', 'Deals']],
          datasets: [{
            label: 'Deals Count',
            data: [newCount, contactedCount, proposalCount, wonCount],
            backgroundColor: ['#3b82f6', '#6366f1', '#8b5cf6', '#10b981'],
            borderRadius: 6,
            maxBarThickness: 44
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          layout: { padding: { top: 8, bottom: 14, left: 4, right: 8 } },
          plugins: { legend: { display: false } },
          scales: {
            y: {
              min: 0,
              suggestedMax: Math.max(5, newCount, contactedCount, proposalCount, wonCount),
              beginAtZero: true,
              grid: { color: '#f1f5f9' },
              ticks: { precision: 0, font: { size: 11 } }
            },
            x: {
              grid: { display: false },
              ticks: {
                autoSkip: false,
                maxRotation: 0,
                minRotation: 0,
                font: { size: 11 }
              }
            }
          }
        }
      });
    }
  }
}
