import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, ActivatedRoute } from '@angular/router';
import { CrmService, GooglePlaceResult } from '../../services/crm.service';
import { AuthService } from '../../services/auth.service';
import { WhatsappOutreachService, WhatsappOutreachContact } from '../../services/whatsapp-outreach.service';
import { ExcelImportService } from '../../services/excel-import.service';

@Component({
  selector: 'app-google-maps-leads',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './google-maps-leads.component.html'
})
export class GoogleMapsLeadsComponent implements OnInit {
  searchQuery: string = '';
  selectedCity: string = '';
  isLoading: boolean = false;
  results: GooglePlaceResult[] = [];
  filteredResults: GooglePlaceResult[] = [];
  availableCategories: string[] = [];
  selectedCategory: string = 'All';
  selectedPlaces: Set<string> = new Set();
  importSuccessMessage: string = '';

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
  ) {}

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      if (params['q']) {
        this.searchQuery = params['q'];
        if (params['city']) {
          this.selectedCity = params['city'];
        }
        this.executeSearch();
      }
    });
  }

  applyTrending(keyword: { label: string; city: string }): void {
    this.searchQuery = keyword.label;
    this.selectedCity = keyword.city;
    this.executeSearch();
  }

  executeSearch(): void {
    const q = this.searchQuery.trim();
    if (!q) return;

    // Demo Mode Gating - Prompt to Buy / Upgrade on search
    if (this.authService.isDemo()) {
      this.authService.triggerDemoLock('Live Google Maps Lead Extraction');
      return;
    }

    this.isLoading = true;
    this.importSuccessMessage = '';
    this.selectedPlaces.clear();
    this.selectedCategory = 'All';

    this.crmService.searchGoogleMaps(q, this.selectedCity.trim()).subscribe({
      next: (data) => {
        this.results = data || [];
        this.extractCategories();
        this.applyCategoryFilter();
        this.isLoading = false;
      },
      error: () => {
        this.results = [];
        this.filteredResults = [];
        this.availableCategories = [];
        this.isLoading = false;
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
    if (this.selectedCategory === 'All') {
      this.filteredResults = this.results;
    } else {
      this.filteredResults = this.results.filter(r => r.category === this.selectedCategory);
    }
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

  importSelected(): void {
    if (this.authService.isDemo()) {
      this.authService.triggerDemoLock('Lead Ingestion to CRM Pipeline');
      return;
    }

    const toImport = this.filteredResults.filter(r => this.selectedPlaces.has(r.place_id) && !r.is_already_lead);
    if (toImport.length === 0) return;

    this.crmService.importGoogleMapsPlaces(toImport).subscribe(res => {
      this.importSuccessMessage = `Successfully imported ${res.count} fresh business leads into your CRM pipeline!`;
      toImport.forEach(r => r.is_already_lead = true);
      this.selectedPlaces.clear();
    });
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
