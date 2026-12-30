import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';
import { CrmService, Lead } from '../../services/crm.service';
import { AuthService } from '../../services/auth.service';
import { WhatsappOutreachService, WhatsappOutreachContact } from '../../services/whatsapp-outreach.service';
import { ExcelImportService } from '../../services/excel-import.service';
import { ExtensionGuideService } from '../../services/extension-guide.service';
import {
  HoldConfirmButtonComponent,
  LiquidHeartComponent,
  MagneticDirective,
  OriginMenuComponent,
  ProgressButtonComponent,
  ProgressButtonState,
  SearchExpandComponent,
  SkeletonLoaderComponent,
  TabGlideDirective,
  ToggleSquashDirective,
  VelocityTiltDirective
} from '../../shared/motion';

@Component({
  selector: 'app-leads',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    HoldConfirmButtonComponent,
    LiquidHeartComponent,
    MagneticDirective,
    OriginMenuComponent,
    ProgressButtonComponent,
    SearchExpandComponent,
    SkeletonLoaderComponent,
    TabGlideDirective,
    ToggleSquashDirective,
    VelocityTiltDirective
  ],
  templateUrl: './leads.component.html'
})
export class LeadsComponent implements OnInit, OnDestroy {
  leads: Lead[] = [];
  filteredLeads: Lead[] = [];
  availableCategories: string[] = [];
  availableCities: string[] = [];

  // Loading & Error States
  isLoadingLeads: boolean = true;
  leadsError: string = '';

  // Tabs & Filters
  activeTab: 'all' | 'pending' | 'contacted' | 'qualified' = 'all';
  searchTerm: string = '';
  searchMatchMode: 'broad' | 'exact' = 'broad';
  onlyFavorites: boolean = false;
  recentLeadSearches: string[] = [];
  favoriteLeadIds: Set<string> = new Set();

  selectedSource: string = 'All';
  selectedCity: string = 'All';
  selectedDateRange: 'all' | 'today' | '7d' | '30d' = 'all';
  selectedScore: string = 'All';
  selectedStatus: string = 'All';
  selectedCategory: string = 'All';
  selectedLeadIds: Set<string> = new Set();
  viewMode: 'table' | 'kanban' = 'table';
  sortBy: string = 'newest';
  kanbanStages: string[] = ['New', 'Contacted', 'Qualified', 'Won', 'Lost'];

  // Table & Kanban Pagination (Default 10 per page)
  currentPage: number = 1;
  pageSize: number = 10;
  kanbanLimits: Record<string, number> = {
    New: 10,
    Contacted: 10,
    Qualified: 10,
    Won: 10,
    Lost: 10
  };

  // Column visibility settings (Origin-Aware Menu)
  columns = {
    email: true,
    company: true,
    source: true,
    score: true,
    status: true
  };

  // Async Button-to-Progress states
  exportCsvState: ProgressButtonState = 'idle';
  recalculateState: ProgressButtonState = 'idle';

  // Notes Modal state
  showNotesModal: boolean = false;
  activeLeadForNotes: Lead | null = null;
  editingNotesText: string = '';

  private importSub?: Subscription;

  // Scoring Settings & Breakdown modal state
  showScoringSettingsModal: boolean = false;
  showBreakdownModal: boolean = false;
  selectedLeadBreakdown: any = null;
  scoringConfig: any = null;
  isRecalculatingScores: boolean = false;
  scoringToast: string = '';

  // New Lead Modal state & mobile progressive disclosure
  showAddModal: boolean = false;
  leadFormError: string = '';
  isSavingLead: boolean = false;
  expandedLeadIds: Set<string> = new Set();
  newLead: Partial<Lead> = {
    name: '',
    phone: '',
    email: '',
    company_name: '',
    category: 'Business & Commercial',
    source: 'Manual Entry',
    status: 'New',
    score: 'Warm',
    budget_value: 0
  };

  // Call Logging Modal state
  showCallModal: boolean = false;
  activeLeadForCall: Lead | null = null;
  callOutcome: string = 'connected';
  callDuration: number = 180;
  callNotes: string = '';
  callSuccessToast: string = '';
  dndWarningToast: string = '';

  // Plan Gating Modal state
  showUpgradeModal: boolean = false;
  lockedFeatureTitle: string = '';

  constructor(
    private crmService: CrmService,
    public authService: AuthService,
    private waOutreach: WhatsappOutreachService,
    private excelImport: ExcelImportService,
    private extensionGuide: ExtensionGuideService,
    private route: ActivatedRoute
  ) {}

  downloadExtension(): void {
    this.extensionGuide.openGuideAndDownload(true);
  }

  ngOnInit(): void {
    this.restoreSavedPreferences();
    this.route.queryParams.subscribe(params => {
      if (params['source']) {
        this.selectedSource = params['source'];
      }
      if (params['q']) {
        this.searchTerm = params['q'];
      }
      if (this.leads.length > 0) {
        this.applyFilters();
      }
    });
    this.loadLeads();
    this.importSub = this.excelImport.importCompleted$.subscribe(res => {
      this.activeTab = 'pending';
      this.selectedStatus = 'All';
      this.callSuccessToast = res.message || `${res.savedNew} new leads imported from Excel, ${res.duplicatesSkipped} duplicates skipped.`;
      setTimeout(() => (this.callSuccessToast = ''), 6000);
      this.loadLeads();
    });
  }

  private restoreSavedPreferences(): void {
    try {
      const favRaw = localStorage.getItem('loomlead_favorite_leads');
      if (favRaw) this.favoriteLeadIds = new Set(JSON.parse(favRaw));
      const recRaw = localStorage.getItem('loomlead_lead_searches');
      if (recRaw) this.recentLeadSearches = JSON.parse(recRaw);
    } catch {}
  }

  ngOnDestroy(): void {
    this.importSub?.unsubscribe();
  }

  openExcelImport(): void {
    this.excelImport.openModal();
  }

  loadLeads(): void {
    this.isLoadingLeads = true;
    this.leadsError = '';
    this.crmService.getLeads().subscribe({
      next: (data) => {
        this.leads = data;
        this.extractCategoriesAndCities();
        this.applyFilters();
        this.isLoadingLeads = false;
      },
      error: () => {
        this.isLoadingLeads = false;
        this.leadsError = 'Could not load leads from the CRM server. Please retry.';
      }
    });
  }

  extractCategoriesAndCities(): void {
    const catSet = new Set<string>();
    const citySet = new Set<string>();
    this.leads.forEach(l => {
      if (l.category && l.category.trim()) catSet.add(l.category.trim());
      if (l.city && l.city.trim()) citySet.add(l.city.trim());
    });
    this.availableCategories = Array.from(catSet).sort();
    this.availableCities = Array.from(citySet).sort();
  }

  setActiveTab(tab: 'all' | 'pending' | 'contacted' | 'qualified'): void {
    this.activeTab = tab;
    this.applyFilters();
  }

  get pendingCount(): number {
    return this.leads.filter(l => l.status === 'New').length;
  }

  get contactedCount(): number {
    return this.leads.filter(l => l.status === 'Contacted').length;
  }

  get googleMapsCount(): number {
    return this.leads.filter(l => this.isGoogleMapsSource(l.source)).length;
  }

  get excelImportCount(): number {
    return this.leads.filter(l => this.isExcelSource(l.source)).length;
  }

  isExcelSource(source?: string): boolean {
    const s = (source || '').toLowerCase();
    return s.includes('excel') || s.includes('csv');
  }

  isGoogleMapsSource(source?: string): boolean {
    const s = (source || '').toLowerCase();
    return s.includes('google');
  }

  getSourceDisplayLabel(source?: string): string {
    if (this.isGoogleMapsSource(source)) return 'Google Maps';
    if (this.isExcelSource(source)) return 'Excel / CSV';
    return source || 'Manual Entry';
  }

  filterBySourceChip(source: string): void {
    this.selectedSource = source;
    this.applyFilters();
  }

  get favoriteCount(): number {
    return this.leads.filter(l => this.favoriteLeadIds.has(l.id)).length;
  }

  isLeadFavorite(id: string): boolean {
    return this.favoriteLeadIds.has(id);
  }

  toggleLeadFavorite(lead: Lead): void {
    if (this.favoriteLeadIds.has(lead.id)) {
      this.favoriteLeadIds.delete(lead.id);
    } else {
      this.favoriteLeadIds.add(lead.id);
    }
    try {
      localStorage.setItem('loomlead_favorite_leads', JSON.stringify(Array.from(this.favoriteLeadIds)));
    } catch {}
    if (this.onlyFavorites) {
      this.applyFilters();
    }
  }

  onSearchSubmitted(term: string): void {
    const clean = (term || '').trim();
    if (clean) {
      this.recentLeadSearches = [clean, ...this.recentLeadSearches.filter(x => x !== clean)].slice(0, 5);
      try {
        localStorage.setItem('loomlead_lead_searches', JSON.stringify(this.recentLeadSearches));
      } catch {}
    }
    this.applyFilters();
  }

  clearRecentLeadSearches(): void {
    this.recentLeadSearches = [];
    try {
      localStorage.removeItem('loomlead_lead_searches');
    } catch {}
  }

  setSortBy(sort: string): void {
    this.sortBy = sort;
    this.applyFilters();
  }

  exportFilteredCsv(): void {
    const list = this.selectedLeadIds.size > 0
      ? this.filteredLeads.filter(l => this.selectedLeadIds.has(l.id))
      : this.filteredLeads;

    if (list.length === 0) {
      this.exportCsvState = 'error';
      setTimeout(() => (this.exportCsvState = 'idle'), 1600);
      return;
    }

    this.exportCsvState = 'loading';
    setTimeout(() => {
      try {
        const escapeCsv = (val: any) => `"${String(val ?? '').replace(/"/g, '""')}"`;
        const headers = ['Name', 'Phone', 'Email', 'Company', 'Category', 'City', 'Source', 'Score', 'Status', 'Notes'];
        const rows = list.map(l => [
          escapeCsv(l.name),
          escapeCsv(l.phone),
          escapeCsv(l.email),
          escapeCsv(l.company_name),
          escapeCsv(l.category),
          escapeCsv(l.city),
          escapeCsv(this.getSourceDisplayLabel(l.source)),
          escapeCsv(`${l.score} (${l.score_value ?? 50})`),
          escapeCsv(l.status),
          escapeCsv(l.notes)
        ].join(','));

        const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `loomlead_leads_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);

        this.exportCsvState = 'success';
        this.callSuccessToast = `Exported ${list.length} lead(s) to CSV.`;
        setTimeout(() => {
          this.exportCsvState = 'idle';
          this.callSuccessToast = '';
        }, 2200);
      } catch {
        this.exportCsvState = 'error';
        setTimeout(() => (this.exportCsvState = 'idle'), 1800);
      }
    }, 280);
  }

  applyFilters(): void {
    const now = Date.now();
    const todayStr = new Date().toISOString().split('T')[0];

    this.filteredLeads = this.leads.filter(l => {
      const matchTab =
        this.activeTab === 'all' ||
        (this.activeTab === 'pending' && l.status === 'New') ||
        (this.activeTab === 'contacted' && l.status === 'Contacted') ||
        (this.activeTab === 'qualified' && ['Qualified', 'Proposal', 'Negotiation', 'Won'].includes(l.status));

      const term = this.searchTerm.trim().toLowerCase();
      let matchSearch = true;
      if (term) {
        const fields = [l.name, l.phone, l.email, l.company_name, l.category, l.city].map(v => (v || '').toLowerCase());
        matchSearch = this.searchMatchMode === 'exact'
          ? fields.some(f => f === term)
          : fields.some(f => f.includes(term));
      }

      const matchFav = !this.onlyFavorites || this.favoriteLeadIds.has(l.id);

      const matchSource =
        this.selectedSource === 'All' ||
        (this.selectedSource === 'Google Maps' && (l.source || '').toLowerCase().includes('google')) ||
        (this.selectedSource === 'Excel Import' && (l.source || '').toLowerCase().includes('excel')) ||
        l.source === this.selectedSource;

      const matchCity = this.selectedCity === 'All' || (l.city || '') === this.selectedCity;
      const matchCategory = this.selectedCategory === 'All' || l.category === this.selectedCategory;
      const matchScore = this.selectedScore === 'All' || l.score === this.selectedScore;
      const matchStatus = this.selectedStatus === 'All' || l.status === this.selectedStatus;

      let matchDate = true;
      if (this.selectedDateRange !== 'all' && l.created_at) {
        if (this.selectedDateRange === 'today') {
          matchDate = l.created_at.startsWith(todayStr);
        } else {
          const createdMs = new Date(l.created_at).getTime();
          const daysMs = this.selectedDateRange === '7d' ? 7 * 86400000 : 30 * 86400000;
          matchDate = (now - createdMs) <= daysMs;
        }
      }

      return matchTab && matchSearch && matchFav && matchSource && matchCity && matchCategory && matchScore && matchStatus && matchDate;
    });

    // Apply sorting
    this.filteredLeads.sort((a, b) => {
      if (this.sortBy === 'score_desc') return (b.score_value || 50) - (a.score_value || 50);
      if (this.sortBy === 'score_asc') return (a.score_value || 50) - (b.score_value || 50);
      if (this.sortBy === 'deal_desc') return (b.budget_value || 0) - (a.budget_value || 0);
      if (this.sortBy === 'name') return a.name.localeCompare(b.name);
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

    this.currentPage = 1;
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredLeads.length / this.pageSize));
  }

  get paginatedLeads(): Lead[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredLeads.slice(start, start + this.pageSize);
  }

  get pageStartIndex(): number {
    if (this.filteredLeads.length === 0) return 0;
    return (this.currentPage - 1) * this.pageSize + 1;
  }

  get pageEndIndex(): number {
    return Math.min(this.currentPage * this.pageSize, this.filteredLeads.length);
  }

  setPage(page: number): void {
    this.currentPage = Math.max(1, Math.min(this.totalPages, page));
  }

  onPageSizeChange(): void {
    this.currentPage = 1;
  }

  getLeadsForStage(stage: string): Lead[] {
    return this.filteredLeads.filter(l => l.status === stage);
  }

  getVisibleLeadsForStage(stage: string): Lead[] {
    const limit = this.kanbanLimits[stage] || 10;
    return this.getLeadsForStage(stage).slice(0, limit);
  }

  showMoreInStage(stage: string): void {
    this.kanbanLimits[stage] = (this.kanbanLimits[stage] || 10) + 10;
  }

  moveLeadStage(lead: Lead, newStage: string): void {
    if (this.authService.isDemo()) {
      this.authService.triggerDemoLock('Update Pipeline Stage');
      return;
    }
    if (lead.status === newStage) return;
    const prev = lead.status;
    lead.status = newStage;
    this.crmService.updateLead(lead.id, { status: newStage }).subscribe({
      next: () => {
        this.callSuccessToast = `Moved "${lead.name}" to ${newStage}.`;
        setTimeout(() => (this.callSuccessToast = ''), 3000);
      },
      error: () => {
        lead.status = prev;
      }
    });
  }

  // Scoring Settings Actions
  openScoringSettings(): void {
    this.crmService.getScoringConfig().subscribe(cfg => {
      this.scoringConfig = cfg || {};
      this.showScoringSettingsModal = true;
    });
  }

  saveScoringConfig(): void {
    if (!this.scoringConfig) return;
    this.crmService.updateScoringConfig(this.scoringConfig).subscribe(() => {
      this.showScoringSettingsModal = false;
      this.scoringToast = 'Lead scoring weights updated successfully.';
      setTimeout(() => this.scoringToast = '', 4000);
      this.loadLeads();
    });
  }

  resetScoringConfig(): void {
    this.crmService.resetScoringConfig().subscribe(cfg => {
      this.scoringConfig = cfg;
      this.scoringToast = 'Scoring configuration reset to default rules.';
      setTimeout(() => this.scoringToast = '', 4000);
    });
  }

  triggerRecalculateScores(): void {
    this.isRecalculatingScores = true;
    this.recalculateState = 'loading';
    this.crmService.recalculateLeadScores().subscribe({
      next: (res) => {
        this.isRecalculatingScores = false;
        this.recalculateState = 'success';
        this.scoringToast = `Enqueued ${res.total_queued || 0} leads for score recalculation. Updating...`;
        setTimeout(() => {
          this.loadLeads();
          this.recalculateState = 'idle';
          this.scoringToast = '';
        }, 1600);
      },
      error: () => {
        this.isRecalculatingScores = false;
        this.recalculateState = 'error';
        setTimeout(() => (this.recalculateState = 'idle'), 1800);
      }
    });
  }

  openScoreBreakdown(lead: Lead): void {
    this.crmService.getLeadScoreBreakdown(lead.id).subscribe(data => {
      this.selectedLeadBreakdown = data;
      this.showBreakdownModal = true;
    });
  }

  resetFilters(): void {
    this.searchTerm = '';
    this.onlyFavorites = false;
    this.searchMatchMode = 'broad';
    this.selectedSource = 'All';
    this.selectedCity = 'All';
    this.selectedDateRange = 'all';
    this.selectedScore = 'All';
    this.selectedStatus = 'All';
    this.selectedCategory = 'All';
    this.applyFilters();
  }

  markAsContacted(lead: Lead): void {
    if (this.authService.isDemo()) {
      this.authService.triggerDemoLock('Update Lead Status');
      return;
    }
    this.crmService.updateLead(lead.id, { status: 'Contacted' }).subscribe(() => {
      lead.status = 'Contacted';
      this.callSuccessToast = `Marked "${lead.name}" as Contacted.`;
      setTimeout(() => (this.callSuccessToast = ''), 3500);
      this.applyFilters();
    });
  }

  openNotesModal(lead: Lead): void {
    this.activeLeadForNotes = lead;
    this.editingNotesText = lead.notes || '';
    this.showNotesModal = true;
  }

  saveLeadNotes(): void {
    if (!this.activeLeadForNotes) return;
    if (this.authService.isDemo()) {
      this.authService.triggerDemoLock('Save Lead Notes');
      return;
    }
    const target = this.activeLeadForNotes;
    this.crmService.updateLead(target.id, { notes: this.editingNotesText }).subscribe(() => {
      target.notes = this.editingNotesText;
      this.showNotesModal = false;
      this.callSuccessToast = `Notes updated for "${target.name}".`;
      setTimeout(() => (this.callSuccessToast = ''), 3500);
    });
  }

  toggleSelectAll(event: any): void {
    if (event.target.checked) {
      this.filteredLeads.forEach(l => this.selectedLeadIds.add(l.id));
    } else {
      this.selectedLeadIds.clear();
    }
  }

  toggleLeadSelect(id: string): void {
    if (this.selectedLeadIds.has(id)) {
      this.selectedLeadIds.delete(id);
    } else {
      this.selectedLeadIds.add(id);
    }
  }

  isLeadExpanded(id: string): boolean {
    return this.expandedLeadIds.has(id);
  }

  toggleLeadDetails(id: string): void {
    if (this.expandedLeadIds.has(id)) {
      this.expandedLeadIds.delete(id);
    } else {
      this.expandedLeadIds.add(id);
    }
  }

  openAddLeadModal(): void {
    if (this.authService.isDemo()) {
      this.authService.triggerDemoLock('Manual Lead Creation');
      return;
    }
    this.leadFormError = '';
    this.isSavingLead = false;
    this.newLead = {
      name: '',
      phone: '',
      email: '',
      company_name: '',
      source: 'Manual Entry',
      status: 'New',
      score: 'Warm',
      budget_value: 0
    };
    this.showAddModal = true;
  }

  saveLead(): void {
    if (this.authService.isDemo()) {
      this.authService.triggerDemoLock('Lead Saving');
      return;
    }
    const name = (this.newLead.name || '').trim();
    const phoneDigits = (this.newLead.phone || '').replace(/\D/g, '');
    if (!name) {
      this.leadFormError = 'Please enter the client or business name.';
      return;
    }
    if (phoneDigits.length < 7) {
      this.leadFormError = 'Please enter a valid phone / WhatsApp number (at least 7 digits).';
      return;
    }
    this.leadFormError = '';
    this.isSavingLead = true;
    this.crmService.addLead(this.newLead).subscribe({
      next: () => {
        this.isSavingLead = false;
        this.showAddModal = false;
        this.callSuccessToast = `Added "${name}" to your CRM leads.`;
        setTimeout(() => (this.callSuccessToast = ''), 3500);
        this.loadLeads();
      },
      error: () => {
        this.isSavingLead = false;
        this.leadFormError = 'Could not save lead right now. Please try again.';
      }
    });
  }

  openCallModal(lead: Lead): void {
    if (lead.is_dnd) {
      this.alertDnd(lead);
      return;
    }
    this.activeLeadForCall = lead;
    this.callOutcome = 'connected';
    this.callDuration = 120;
    this.callNotes = '';
    this.showCallModal = true;
  }

  alertDnd(lead: Lead): void {
    this.dndWarningToast = `🛑 DND SUPPRESSED: Cannot contact "${lead.name}" (${lead.phone}). Reason: ${lead.dnd_reason || 'Client is in Do-Not-Disturb suppression list'}.`;
    setTimeout(() => {
      this.dndWarningToast = '';
    }, 6000);
  }

  submitCallLog(): void {
    if (this.activeLeadForCall) {
      this.crmService.logCall(this.activeLeadForCall.id, this.callOutcome, this.callDuration, this.callNotes).subscribe();
    }
    this.callSuccessToast = `Call logged with ${this.activeLeadForCall?.name} (Outcome: ${this.callOutcome})`;
    this.showCallModal = false;
    setTimeout(() => this.callSuccessToast = '', 4000);
  }

  triggerPlanGating(feature: string): void {
    this.lockedFeatureTitle = feature;
    this.showUpgradeModal = true;
  }

  deleteLead(id: string): void {
    this.crmService.deleteLead(id).subscribe(() => {
      this.leads = this.leads.filter(l => l.id !== id);
      this.selectedLeadIds.delete(id);
      this.favoriteLeadIds.delete(id);
      this.applyFilters();
      this.callSuccessToast = 'Lead removed from CRM.';
      setTimeout(() => (this.callSuccessToast = ''), 3000);
    });
  }

  deleteSelectedLeads(): void {
    const ids = Array.from(this.selectedLeadIds);
    if (ids.length === 0) return;
    ids.forEach(id => {
      this.crmService.deleteLead(id).subscribe();
    });
    this.leads = this.leads.filter(l => !this.selectedLeadIds.has(l.id));
    this.selectedLeadIds.clear();
    this.applyFilters();
    this.callSuccessToast = `Deleted ${ids.length} selected lead(s).`;
    setTimeout(() => (this.callSuccessToast = ''), 3500);
  }

  private mapLeadsToOutreach(items: Lead[]): WhatsappOutreachContact[] {
    return items.map(l => ({
      lead_id: l.id,
      business_name: l.company_name || l.name,
      phone: l.phone,
      category: l.category || 'Business',
      city: '',
      website: l.website || '',
      rating: l.google_rating,
      is_dnd: !!l.is_dnd
    }));
  }

  launchWhatsappChatbotSelected(tab: 'sender' | 'community' = 'sender'): void {
    const selected = this.filteredLeads.filter(l => this.selectedLeadIds.has(l.id));
    if (selected.length === 0) return;
    this.waOutreach.openLauncher(this.mapLeadsToOutreach(selected), { initialTab: tab });
  }

  launchWhatsappChatbotSingle(lead: Lead): void {
    if (lead.is_dnd) {
      this.alertDnd(lead);
      return;
    }
    this.waOutreach.openLauncher(this.mapLeadsToOutreach([lead]), { initialTab: 'sender' });
  }
}
