import { Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, ActivatedRoute } from '@angular/router';
import { CrmService, GooglePlaceResult } from '../../services/crm.service';
import { AuthService } from '../../services/auth.service';
import { WhatsappOutreachService, WhatsappOutreachContact } from '../../services/whatsapp-outreach.service';
import { ExcelImportService } from '../../services/excel-import.service';
import {
  LiquidHeartComponent,
  PaginatePipe,
  ProgressButtonComponent,
  ProgressButtonState,
  SearchExpandComponent,
  SkeletonLoaderComponent,
  TabGlideDirective,
  TablePaginationComponent,
  ToggleSquashDirective,
  VelocityTiltDirective
} from '../../shared/motion';

@Component({
  selector: 'app-google-maps-leads',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    LiquidHeartComponent,
    PaginatePipe,
    ProgressButtonComponent,
    SearchExpandComponent,
    SkeletonLoaderComponent,
    TabGlideDirective,
    TablePaginationComponent,
    ToggleSquashDirective,
    VelocityTiltDirective
  ],
  templateUrl: './google-maps-leads.component.html'
})
export class GoogleMapsLeadsComponent implements OnInit {
  searchQuery: string = '';
  selectedCity: string = '';
  matchType: 'broad' | 'exact' = 'broad';
  websiteFilter: 'all' | 'no_website' | 'has_website' | 'starred' = 'all';
  recentKeywords: string[] = [];
  starredPlaceIds: Set<string> = new Set();

  isLoading: boolean = false;
  results: GooglePlaceResult[] = [];
  filteredResults: GooglePlaceResult[] = [];
  availableCategories: string[] = [];
  selectedCategory: string = 'All';
  selectedPlaces: Set<string> = new Set();
  resultsPage: number = 1;
  resultsPageSize: number = 10;
  importSuccessMessage: string = '';
  importErrorMessage: string = '';
  searchValidationError: string = '';
  expandedPlaceIds: Set<string> = new Set();
  isImporting: boolean = false;
  importingPlaceId: string = '';

  searchBtnState: ProgressButtonState = 'idle';
  saveAllBtnState: ProgressButtonState = 'idle';

  @ViewChild('trendingRail') trendingRailRef?: ElementRef<HTMLElement>;

  scrollTrending(direction: number): void {
    const el = this.trendingRailRef?.nativeElement;
    if (!el) return;
    el.scrollBy({ left: direction * 240, behavior: 'smooth' });
  }

  onTrendingKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      this.scrollTrending(1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.scrollTrending(-1);
    }
  }

  trendingKeywords = [
    { label: 'Coaching Institutes', city: 'Kanpur', icon: 'bi-mortarboard-fill', emoji: '🎓', color: '#6366f1' },
    { label: 'Top Hospitals', city: 'Kanpur', icon: 'bi-hospital-fill', emoji: '🏥', color: '#ef4444' },
    { label: 'Real Estate Agents', city: 'Mumbai', icon: 'bi-buildings-fill', emoji: '🏢', color: '#3b82f6' },
    { label: 'Dental Clinics', city: 'Delhi', icon: 'bi-heart-pulse-fill', emoji: '🦷', color: '#06b6d4' },
    { label: 'Gyms & Fitness', city: 'Bangalore', icon: 'bi-lightning-charge-fill', emoji: '🏋️', color: '#f59e0b' },
    { label: 'Interior Designers', city: 'Pune', icon: 'bi-palette-fill', emoji: '🎨', color: '#ec4899' },
    { label: 'Chartered Accountants', city: 'Hyderabad', icon: 'bi-briefcase-fill', emoji: '💼', color: '#10b981' },
    { label: 'Digital Marketing Agencies', city: 'Ahmedabad', icon: 'bi-laptop-fill', emoji: '💻', color: '#8b5cf6' }
  ];

  constructor(
    private crmService: CrmService,
    public authService: AuthService,
    private waOutreach: WhatsappOutreachService,
    private excelImport: ExcelImportService,
    private route: ActivatedRoute
  ) { }

  ngOnInit(): void {
    try {
      const rec = localStorage.getItem('loomlead_kw_recent');
      if (rec) this.recentKeywords = JSON.parse(rec);
      const stars = localStorage.getItem('loomlead_starred_places');
      if (stars) this.starredPlaceIds = new Set(JSON.parse(stars));
    } catch { }

    this.route.queryParams.subscribe(params => {
      if (params['match'] === 'exact' || params['match'] === 'broad') {
        this.matchType = params['match'];
      }
      if (params['q']) {
        this.searchQuery = params['q'];
        if (params['city']) {
          this.selectedCity = params['city'];
        }
        this.executeSearch();
      }
    });
  }

  clearRecentKeywords(): void {
    this.recentKeywords = [];
    try {
      localStorage.removeItem('loomlead_kw_recent');
    } catch { }
  }

  isStarred(placeId: string): boolean {
    return this.starredPlaceIds.has(placeId);
  }

  toggleStar(place: GooglePlaceResult): void {
    if (this.starredPlaceIds.has(place.place_id)) {
      this.starredPlaceIds.delete(place.place_id);
    } else {
      this.starredPlaceIds.add(place.place_id);
    }
    try {
      localStorage.setItem('loomlead_starred_places', JSON.stringify(Array.from(this.starredPlaceIds)));
    } catch { }
    if (this.websiteFilter === 'starred') {
      this.applyCategoryFilter();
    }
  }

  setWebsiteFilter(filter: 'all' | 'no_website' | 'has_website' | 'starred'): void {
    this.websiteFilter = filter;
    this.applyCategoryFilter();
  }

  applyTrending(keyword: { label: string; city: string }): void {
    this.searchQuery = keyword.label;
    this.selectedCity = keyword.city;
    this.executeSearch();
  }

  isPlaceExpanded(placeId: string): boolean {
    return this.expandedPlaceIds.has(placeId);
  }

  togglePlaceDetails(placeId: string): void {
    if (this.expandedPlaceIds.has(placeId)) {
      this.expandedPlaceIds.delete(placeId);
    } else {
      this.expandedPlaceIds.add(placeId);
    }
  }

  executeSearch(): void {
    const q = this.searchQuery.trim();
    if (!q) {
      this.searchValidationError = 'Enter a business niche (e.g. "Dental Clinics" or "Real Estate") or tap a trending chip above.';
      return;
    }
    this.searchValidationError = '';

    // Demo Mode Gating - Prompt to Buy / Upgrade on search
    if (this.authService.isDemo()) {
      this.authService.triggerDemoLock('Live Google Maps Lead Extraction');
      return;
    }

    this.recentKeywords = [q, ...this.recentKeywords.filter(x => x !== q)].slice(0, 6);
    try {
      localStorage.setItem('loomlead_kw_recent', JSON.stringify(this.recentKeywords));
    } catch { }

    this.isLoading = true;
    this.searchBtnState = 'loading';
    this.importSuccessMessage = '';
    this.importErrorMessage = '';
    this.selectedPlaces.clear();
    this.selectedCategory = 'All';

    const effectiveQuery = this.matchType === 'exact' ? `"${q}"` : q;
    this.crmService.searchGoogleMaps(effectiveQuery, this.selectedCity.trim()).subscribe({
      next: (data) => {
        this.results = data || [];
        this.extractCategories();
        this.applyCategoryFilter();
        this.isLoading = false;
        this.searchBtnState = 'success';
        setTimeout(() => (this.searchBtnState = 'idle'), 1500);
      },
      error: () => {
        this.results = [];
        this.filteredResults = [];
        this.availableCategories = [];
        this.isLoading = false;
        this.searchBtnState = 'error';
        setTimeout(() => (this.searchBtnState = 'idle'), 1800);
      }
    });
  }

  extractCategories(): void {
    const set = new Set<string>();
    this.results.forEach(r => {
      if (r.category && r.category.trim()) {
        set.add(r.category.trim());
      }
    });
    this.availableCategories = Array.from(set).sort();
  }

  applyCategoryFilter(): void {
    this.filteredResults = this.results.filter(r => {
      const catOk = this.selectedCategory === 'All' || r.category === this.selectedCategory;
      const webOk =
        this.websiteFilter === 'all' ||
        (this.websiteFilter === 'no_website' && !r.website) ||
        (this.websiteFilter === 'has_website' && !!r.website) ||
        (this.websiteFilter === 'starred' && this.starredPlaceIds.has(r.place_id));
      return catOk && webOk;
    });
    this.resultsPage = 1;
  }

  toggleSelectAll(event: any): void {
    if (event.target.checked) {
      this.filteredResults.forEach(r => this.selectedPlaces.add(r.place_id));
    } else {
      this.selectedPlaces.clear();
    }
  }

  togglePlace(placeId: string): void {
    if (this.selectedPlaces.has(placeId)) {
      this.selectedPlaces.delete(placeId);
    } else {
      this.selectedPlaces.add(placeId);
    }
  }

  get freshPlacesCount(): number {
    return this.filteredResults.filter(r => !r.is_already_lead).length;
  }

  get selectedFreshCount(): number {
    return this.filteredResults.filter(r => this.selectedPlaces.has(r.place_id) && !r.is_already_lead).length;
  }

  private savePlacesToDatabase(toImport: GooglePlaceResult[], singlePlaceId: string = '', isBulkAll: boolean = false): void {
    if (this.authService.isDemo()) {
      this.authService.triggerDemoLock('Lead Ingestion to CRM Pipeline');
      return;
    }
    if (toImport.length === 0 || this.isImporting) return;

    this.isImporting = true;
    this.importingPlaceId = singlePlaceId;
    if (isBulkAll) this.saveAllBtnState = 'loading';
    this.importErrorMessage = '';
    this.importSuccessMessage = '';

    this.crmService.importGoogleMapsPlaces(toImport, this.searchQuery.trim()).subscribe({
      next: (res) => {
        this.isImporting = false;
        this.importingPlaceId = '';
        if (isBulkAll) {
          this.saveAllBtnState = 'success';
          setTimeout(() => (this.saveAllBtnState = 'idle'), 1800);
        }
        toImport.forEach(r => {
          r.is_already_lead = true;
          this.selectedPlaces.delete(r.place_id);
        });
        this.importSuccessMessage = `Saved ${res.count} Google Maps lead(s) into your PostgreSQL CRM Database (tagged as Source: Google Maps).`;
      },
      error: (err) => {
        this.isImporting = false;
        this.importingPlaceId = '';
        if (isBulkAll) {
          this.saveAllBtnState = 'error';
          setTimeout(() => (this.saveAllBtnState = 'idle'), 1800);
        }
        this.importErrorMessage = err?.error?.message || 'Failed to save Google Maps leads to database. Please check your connection or sign in again.';
      }
    });
  }

  importSelected(): void {
    const toImport = this.filteredResults.filter(r => this.selectedPlaces.has(r.place_id) && !r.is_already_lead);
    this.savePlacesToDatabase(toImport);
  }

  importAllFresh(): void {
    const toImport = this.filteredResults.filter(r => !r.is_already_lead);
    this.savePlacesToDatabase(toImport, '', true);
  }

  importSingle(place: GooglePlaceResult): void {
    if (place.is_already_lead) return;
    this.savePlacesToDatabase([place], place.place_id);
  }

  private mapPlacesToOutreachContacts(places: GooglePlaceResult[]): WhatsappOutreachContact[] {
    return places.map(p => ({
      business_name: p.name,
      phone: p.phone,
      category: p.category || this.searchQuery || 'Business',
      city: p.city || this.selectedCity || '',
      website: p.website || '',
      rating: p.rating
    }));
  }

  launchWhatsappChatbotSelected(tab: 'sender' | 'community' = 'sender'): void {
    const selected = this.filteredResults.filter(r => this.selectedPlaces.has(r.place_id));
    if (selected.length === 0) return;
    this.waOutreach.openLauncher(this.mapPlacesToOutreachContacts(selected), { initialTab: tab });
  }

  launchWhatsappChatbotSingle(place: GooglePlaceResult): void {
    this.waOutreach.openLauncher(this.mapPlacesToOutreachContacts([place]), { initialTab: 'sender' });
  }

  /**
   * Generates and downloads a .vcf (vCard 3.0) file containing selected (or all filtered)
   * business contacts so users can import them directly into Android/iPhone Contacts.
   */
  openExcelImport(): void {
    this.excelImport.openModal();
  }

  downloadContactsVcf(): void {
    const selected = this.filteredResults.filter(r => this.selectedPlaces.has(r.place_id));
    const list = selected.length > 0 ? selected : this.filteredResults;
    if (list.length === 0) return;

    const escapeVcf = (val: string) =>
      String(val || '').replace(/[\r\n]+/g, ' ').replace(/;/g, '\\;').replace(/,/g, '\\,');

    const vcards = list.map(place => {
      const cleanName = escapeVcf(place.name);
      const cleanCategory = escapeVcf(place.category || 'Business');
      const cleanAddress = escapeVcf(place.address || '');
      const cleanCity = escapeVcf(place.city || '');
      const phone = String(place.phone || '').replace(/[^\d+]/g, '');
      const lines = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `FN:${cleanName}`,
        `ORG:${cleanName};${cleanCategory}`,
        phone ? `TEL;TYPE=CELL,VOICE:${phone}` : '',
        place.website ? `URL:${place.website}` : '',
        (cleanAddress || cleanCity) ? `ADR;TYPE=WORK:;;${cleanAddress};${cleanCity};;;` : '',
        `NOTE:Category: ${cleanCategory} | Rating: ${place.rating || 0} (${place.user_ratings_total || 0} reviews) | LoomLead`,
        'END:VCARD'
      ].filter(Boolean);
      return lines.join('\r\n');
    }).join('\r\n');

    const blob = new Blob([vcards], { type: 'text/vcard;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    const slug = (this.selectedCity || this.searchQuery || 'loomlead')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    a.href = url;
    a.download = `${slug || 'loomlead'}_contacts_${list.length}.vcf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);

    this.importSuccessMessage = `Downloaded ${list.length} contacts as a phone-ready .vcf file! Open it on your phone or Google Contacts to import directly.`;
  }
}
