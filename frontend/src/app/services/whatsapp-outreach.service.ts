import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';

export interface ChatbotMenuOption {
  key: string;
  label: string;
  reply: string;
}

export interface WhatsappChatbotTemplate {
  id?: string;
  name: string;
  category_match: string;
  target_website_mode?: 'no_website' | 'has_website' | 'any';
  website_flow_blueprint: string;
  message_template: string;
  chatbot_menu_json: ChatbotMenuOption[];
  is_default?: boolean;
}

export interface WhatsappCommunity {
  id: string;
  name: string;
  category_tag: string;
  description?: string;
  default_message?: string;
  member_count: number;
  created_at?: string;
}

export interface WhatsappOutreachContact {
  lead_id?: string | null;
  business_name: string;
  phone: string;
  category?: string;
  city?: string;
  website?: string;
  rating?: number;
  is_dnd?: boolean;
}

export interface PreparedQueueItem {
  lead_id?: string | null;
  business_name: string;
  category: string;
  city: string;
  phone: string;
  website: string;
  matched_template_name: string;
  rendered_message: string;
  wa_phone: string;
  whatsapp_web_url: string;
  wa_me_url: string;
  is_dnd: boolean;
  dnd_reason?: string | null;
  status: 'ready' | 'skipped_dnd' | 'launched';
}

export interface LauncherModalState {
  isOpen: boolean;
  contacts: WhatsappOutreachContact[];
  communityId?: string | null;
  communityName?: string | null;
  initialTab?: 'sender' | 'community';
}

@Injectable({
  providedIn: 'root'
})
export class WhatsappOutreachService {
  private apiUrl = 'https://api.yogkart.com/loomlead/api/v1/whatsapp-chatbot';

  private launcherSubject = new BehaviorSubject<LauncherModalState>({
    isOpen: false,
    contacts: [],
    communityId: null,
    communityName: null,
    initialTab: 'sender'
  });

  public launcher$ = this.launcherSubject.asObservable();

  constructor(private http: HttpClient) {}

  openLauncher(
    contacts: WhatsappOutreachContact[],
    options: { communityId?: string | null; communityName?: string | null; initialTab?: 'sender' | 'community' } = {}
  ): void {
    this.launcherSubject.next({
      isOpen: true,
      contacts: contacts || [],
      communityId: options.communityId || null,
      communityName: options.communityName || null,
      initialTab: options.initialTab || 'sender'
    });
  }

  closeLauncher(): void {
    this.launcherSubject.next({
      isOpen: false,
      contacts: [],
      communityId: null,
      communityName: null,
      initialTab: 'sender'
    });
  }

  // =========================================================================
  // CLIENT-SIDE LIVE PREVIEW & ZERO-API WHATSAPP LINK BUILDER
  // =========================================================================

  formatWhatsappNumber(rawPhone: string): string {
    if (!rawPhone) return '';
    const digits = String(rawPhone).replace(/[^\d]/g, '');
    if (digits.length === 10) return `91${digits}`;
    if (digits.startsWith('0') && digits.length === 11) return `91${digits.slice(1)}`;
    return digits;
  }

  extractDomainName(websiteUrl?: string): string {
    if (!websiteUrl || websiteUrl === 'N/A') return '';
    try {
      const normalized = /^https?:\/\//i.test(websiteUrl) ? websiteUrl : `https://${websiteUrl}`;
      return new URL(normalized).hostname.replace(/^www\./i, '') || websiteUrl;
    } catch {
      return String(websiteUrl).replace(/^https?:\/\/(www\.)?/i, '').split('/')[0];
    }
  }

  renderMessagePreview(
    contact: WhatsappOutreachContact,
    templateText: string,
    flowBlueprint: string,
    menuOptions: ChatbotMenuOption[]
  ): string {
    const businessName = contact.business_name || 'Business Partner';
    const category = contact.category || 'Business';
    const city = contact.city || 'your city';
    const phone = contact.phone || '';
    const hasWebsite = Boolean(contact.website && String(contact.website).trim() && contact.website !== 'N/A');
    const domainName = hasWebsite ? this.extractDomainName(contact.website) : 'your business website';
    const websiteStatus = hasWebsite
      ? `aapki website ${domainName} ke maintenance, domain/server & upgrades ke liye`
      : 'abhi aapki dedicated website list nahi hai';

    const menuText = Array.isArray(menuOptions) && menuOptions.length > 0
      ? menuOptions.map(m => `*${m.key}.* ${m.label}`).join('\n')
      : '*1.* Website Flow & Demo Dekhein\n*2.* Package & Pricing\n*3.* Free Call Back';

    return (templateText || '')
      .replace(/\{\{website_flow\}\}/gi, flowBlueprint || '')
      .replace(/\{\{chatbot_menu\}\}/gi, menuText)
      .replace(/\{\{business_name\}\}/gi, businessName)
      .replace(/\{\{name\}\}/gi, businessName)
      .replace(/\{\{category\}\}/gi, category)
      .replace(/\{\{city\}\}/gi, city)
      .replace(/\{\{phone\}\}/gi, phone)
      .replace(/\{\{domain_name\}\}/gi, domainName)
      .replace(/\{\{website_status\}\}/gi, websiteStatus)
      .replace(/\{\{website\}\}/gi, hasWebsite ? (contact.website || '') : 'No Website');
  }

  buildWhatsappUrls(phone: string, message: string): { waPhone: string; webUrl: string; waMeUrl: string } {
    const waPhone = this.formatWhatsappNumber(phone);
    const encoded = encodeURIComponent(message || '');
    return {
      waPhone,
      webUrl: waPhone ? `https://web.whatsapp.com/send?phone=${waPhone}&text=${encoded}` : '',
      waMeUrl: waPhone ? `https://wa.me/${waPhone}?text=${encoded}` : ''
    };
  }

  launchWhatsappWindow(url: string): void {
    if (!url) return;
    window.open(url, 'loomlead_wa_sender', 'noopener,noreferrer');
  }

  // =========================================================================
  // BACKEND API CALLS
  // =========================================================================

  getTemplates(): Observable<WhatsappChatbotTemplate[]> {
    return this.http.get<any>(`${this.apiUrl}/templates`).pipe(
      map(res => res?.data || []),
      catchError(() => of([]))
    );
  }

  createTemplate(tpl: WhatsappChatbotTemplate): Observable<WhatsappChatbotTemplate> {
    return this.http.post<any>(`${this.apiUrl}/templates`, tpl).pipe(map(res => res.data));
  }

  updateTemplate(id: string, tpl: Partial<WhatsappChatbotTemplate>): Observable<WhatsappChatbotTemplate> {
    return this.http.put<any>(`${this.apiUrl}/templates/${id}`, tpl).pipe(map(res => res.data));
  }

  deleteTemplate(id: string): Observable<boolean> {
    return this.http.delete<any>(`${this.apiUrl}/templates/${id}`).pipe(map(res => !!res.success));
  }

  getCommunities(): Observable<WhatsappCommunity[]> {
    return this.http.get<any>(`${this.apiUrl}/communities`).pipe(
      map(res => res?.data || []),
      catchError(() => of([]))
    );
  }

  createCommunity(payload: { name: string; category_tag?: string; description?: string; default_message?: string }): Observable<WhatsappCommunity> {
    return this.http.post<any>(`${this.apiUrl}/communities`, payload).pipe(map(res => res.data));
  }

  deleteCommunity(id: string): Observable<boolean> {
    return this.http.delete<any>(`${this.apiUrl}/communities/${id}`).pipe(map(res => !!res.success));
  }

  getCommunityMembers(communityId: string): Observable<{ community: WhatsappCommunity; members: any[] } | null> {
    return this.http.get<any>(`${this.apiUrl}/communities/${communityId}/members`).pipe(
      map(res => res?.data || null),
      catchError(() => of(null))
    );
  }

  addMembersToCommunity(communityId: string, contacts: WhatsappOutreachContact[]): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/communities/${communityId}/members`, { contacts }).pipe(
      map(res => res)
    );
  }

  removeCommunityMember(communityId: string, memberId: string): Observable<boolean> {
    return this.http.delete<any>(`${this.apiUrl}/communities/${communityId}/members/${memberId}`).pipe(
      map(res => !!res.success)
    );
  }

  prepareQueue(payload: {
    contacts?: WhatsappOutreachContact[];
    community_id?: string | null;
    template_id?: string | null;
    message_template?: string;
    website_flow_blueprint?: string;
    chatbot_menu_json?: ChatbotMenuOption[];
    auto_match_category?: boolean;
  }): Observable<{ total: number; ready_count: number; dnd_blocked_count: number; queue: PreparedQueueItem[] }> {
    return this.http.post<any>(`${this.apiUrl}/prepare-queue`, payload).pipe(map(res => res.data));
  }

  logSend(payload: {
    community_id?: string | null;
    lead_id?: string | null;
    business_name: string;
    phone: string;
    category?: string;
    rendered_message: string;
    launch_method: string;
    status: string;
  }): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/log-send`, payload).pipe(
      map(res => res?.data),
      catchError(() => of(null))
    );
  }

  getLogs(limit: number = 50): Observable<any[]> {
    return this.http.get<any>(`${this.apiUrl}/logs`, { params: { limit: String(limit) } }).pipe(
      map(res => res?.data || []),
      catchError(() => of([]))
    );
  }

  aiCustomizePitch(contact: WhatsappOutreachContact, goalPrompt: string = ''): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/ai-customize`, {
      contact,
      goal_prompt: goalPrompt
    }).pipe(map(res => res.data));
  }

  aiChatReply(contact: WhatsappOutreachContact, message: string, menuOptions: ChatbotMenuOption[] = []): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/ai-reply`, {
      contact,
      message,
      menu_options: menuOptions
    }).pipe(map(res => res.data));
  }

  convertToProject(payload: {
    lead_id?: string | null;
    log_id?: string | null;
    community_id?: string | null;
    business_name: string;
    phone: string;
    category?: string;
    city?: string;
    website?: string;
    project_type: string;
    stage: string;
    budget_value: number;
    requirements_notes?: string;
  }): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/convert-to-project`, payload).pipe(map(res => res));
  }
}
