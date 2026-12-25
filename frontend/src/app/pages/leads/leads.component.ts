import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';
import { CrmService, Lead } from '../../services/crm.service';
import { AuthService } from '../../services/auth.service';
import { WhatsappOutreachService, WhatsappOutreachContact } from '../../services/whatsapp-outreach.service';
import { ExcelImportService } from '../../services/excel-import.service';
import { ExtensionGuideService } from '../../services/extension-guide.service';

@Component({
  selector: 'app-leads',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './leads.component.html'
})
export class LeadsComponent implements OnInit, OnDestroy {
  leads: Lead[] = [];
  filteredLeads: Lead[] = [];
  availableCategories: string[] = [];
  availableCities: string[] = [];

  // Tabs & Filters
  activeTab: 'all' | 'pending' | 'contacted' | 'qualified' = 'all';
  searchTerm: string = '';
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

  // New Lead Modal state
  showAddModal: boolean = false;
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
    private extensionGuide: ExtensionGuideService
  ) {}

  downloadExtension(): void {
    this.extensionGuide.openGuideAndDownload(true);
  }

  ngOnInit(): void {
    this.loadLeads();
    this.importSub = this.excelImport.importCompleted$.subscribe(res => {
      this.activeTab = 'pending';
      this.selectedStatus = 'All';
      this.callSuccessToast = res.message || `${res.savedNew} new leads imported from Excel, ${res.duplicatesSkipped} duplicates skipped.`;
      setTimeout(() => (this.callSuccessToast = ''), 6000);
      this.loadLeads();
    });
  }

  ngOnDestroy(): void {
    this.importSub?.unsubscribe();
  }

  openExcelImport(): void {
    this.excelImport.openModal();
  }

  loadLeads(): void {
    this.crmService.getLeads().subscribe(data => {
      this.leads = data;
      this.extractCategoriesAndCities();
      this.applyFilters();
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

  isExcelSource(source?: string): boolean {
    const s = (source || '').toLowerCase();
    return s.includes('excel');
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

      const term = this.searchTerm.toLowerCase();
      const matchSearch = !term ||
        l.name.toLowerCase().includes(term) ||
        (l.phone && l.phone.includes(this.searchTerm)) ||
        (l.email && l.email.toLowerCase().includes(term)) ||
        (l.company_name && l.company_name.toLowerCase().includes(term)) ||
        (l.category && l.category.toLowerCase().includes(term)) ||
        (l.city && l.city.toLowerCase().includes(term));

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

      return matchTab && matchSearch && matchSource && matchCity && matchCategory && matchScore && matchStatus && matchDate;
    });

    // Apply sorting
    this.filteredLeads.sort((a, b) => {
      if (this.sortBy === 'score_desc') return (b.score_value || 50) - (a.score_value || 50);
      if (this.sortBy === 'score_asc') return (a.score_value || 50) - (b.score_value || 50);
      if (this.sortBy === 'deal_desc') return (b.budget_value || 0) - (a.budget_value || 0);
      if (this.sortBy === 'name') return a.name.localeCompare(b.name);
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }

  getLeadsForStage(stage: string): Lead[] {
    return this.filteredLeads.filter(l => l.status === stage);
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
    if (confirm('Reset scoring configuration back to system defaults?')) {
      this.crmService.resetScoringConfig().subscribe(cfg => {
        this.scoringConfig = cfg;
        this.scoringToast = 'Scoring configuration reset to default rules.';
        setTimeout(() => this.scoringToast = '', 4000);
      });
    }
  }

  triggerRecalculateScores(): void {
    this.isRecalculatingScores = true;
    this.crmService.recalculateLeadScores().subscribe({
      next: (res) => {
        this.isRecalculatingScores = false;
        this.scoringToast = `Enqueued ${res.total_queued || 0} leads for score recalculation. Updating...`;
        setTimeout(() => {
          this.loadLeads();
          this.scoringToast = '';
        }, 1500);
      },
      error: () => {
        this.isRecalculatingScores = false;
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

  openAddLeadModal(): void {
    if (this.authService.isDemo()) {
      this.authService.triggerDemoLock('Manual Lead Creation');
      return;
    }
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
    if (!this.newLead.name || !this.newLead.phone) return;
    this.crmService.addLead(this.newLead).subscribe(() => {
      this.showAddModal = false;
      this.loadLeads();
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
    if (confirm('Are you sure you want to delete this lead?')) {
      this.crmService.deleteLead(id).subscribe(() => {
        this.leads = this.leads.filter(l => l.id !== id);
        this.applyFilters();
      });
    }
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
