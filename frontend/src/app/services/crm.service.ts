import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { map, catchError, tap } from 'rxjs/operators';

export interface Lead {
  id: string;
  name: string;
  phone: string;
  email: string;
  company_name: string;
  category?: string;
  city?: string;
  notes?: string;
  import_batch_id?: string | null;
  source: string;
  sources?: string[];
  status: string;
  score: 'Hot' | 'Warm' | 'Cold';
  score_value?: number;
  score_breakdown?: any;
  website?: string;
  google_rating?: number;
  review_count?: number;
  budget_value: number;
  next_followup_at: string;
  created_at: string;
  is_dnd?: boolean;
  dnd_reason?: string;
  last_seen_at?: string;
}

export interface SuppressionEntry {
  id: string;
  type: 'phone' | 'email';
  value: string;
  reason: 'stop_keyword' | 'unsubscribe' | 'manual' | 'bounce';
  created_at: string;
}

export interface ApiKeyItem {
  id: string;
  name: string;
  key_prefix: string;
  scopes: string[];
  last_used_at?: string;
  expires_at?: string;
  is_revoked: boolean;
  created_at: string;
  raw_key?: string;
}

export interface WebhookSubscriptionItem {
  id: string;
  url: string;
  events: string[];
  secret: string;
  is_active: boolean;
  description?: string;
  created_at: string;
  updated_at: string;
}

export interface WebhookDeliveryItem {
  id: string;
  webhook_id: string;
  event: string;
  status: 'pending' | 'success' | 'failed';
  status_code?: number;
  attempt: number;
  max_attempts: number;
  next_retry_at?: string;
  error_message?: string;
  created_at: string;
  delivered_at?: string;
  webhook_url?: string;
  webhook_description?: string;
  payload?: any;
  response_body?: string;
}

export interface SequenceStep {
  id?: string;
  sequence_id?: string;
  step_order: number;
  day_offset: number;
  minute_offset?: number | null;
  channel: 'email' | 'whatsapp';
  template_id?: string | null;
  subject?: string;
  body_content: string;
}

export interface Sequence {
  id: string;
  name: string;
  status: 'active' | 'paused' | 'draft' | 'archived';
  daily_limit: number;
  send_window_start: string;
  send_window_end: string;
  timezone: string;
  total_enrolled?: number;
  active_enrolled?: number;
  replied_count?: number;
  completed_count?: number;
  messages_sent?: number;
  total_steps?: number;
  steps?: SequenceStep[];
  created_at?: string;
}

export interface SequenceSender {
  id: string;
  email: string;
  display_name: string;
  daily_cap: number;
  sent_today: number;
  is_active: boolean;
}

export interface EmailSenderAccount {
  id: string;
  sender_name: string;
  email: string;
  provider: 'smtp' | 'gmail_smtp' | 'resend' | 'sendgrid' | 'brevo' | 'custom_api';
  smtp_host?: string;
  smtp_port?: number;
  smtp_secure?: boolean;
  smtp_user?: string;
  api_endpoint?: string;
  secret_source: 'encrypted' | 'env_ref';
  secret_env_key?: string;
  secret_hint: string;
  daily_limit: number;
  sent_today: number;
  is_active: boolean;
  last_verified_at?: string;
  last_error?: string;
  created_at?: string;
}

export interface EmailCampaignTemplate {
  id?: string;
  branch_key: 'has_website' | 'no_website';
  name: string;
  subject: string;
  body_html: string;
  updated_at?: string;
}

export interface EmailDryRunItem {
  lead_id: string;
  recipient_email: string;
  recipient_name: string;
  company_name: string;
  source: string;
  detected_website: string | null;
  website_status: 'valid_website' | 'unreachable_website' | 'no_website';
  routing_branch: 'has_website' | 'no_website';
  template_name: string;
  sender_id: string;
  sender_email: string;
  sender_name: string;
  subject: string;
  rendered_body: string;
  status: 'Queued' | 'Skipped';
  error_reason: string | null;
}

export interface EmailCampaignItem {
  id: string;
  name: string;
  sender_mode: 'explicit' | 'round_robin';
  sender_id?: string;
  sender_email?: string;
  sender_name?: string;
  fallback_enabled: boolean;
  source_filter: string;
  status_filter: string;
  website_check_live: boolean;
  allow_resend: boolean;
  delay_seconds: number;
  batch_limit: number;
  status: 'draft' | 'scheduled' | 'queued' | 'running' | 'completed' | 'paused' | 'failed';
  total_targets: number;
  queued_count: number;
  sent_count: number;
  failed_count: number;
  skipped_count: number;
  scheduled_at?: string;
  created_at: string;
}

export interface EmailOutreachLogItem {
  id: string;
  campaign_id: string;
  campaign_name?: string;
  lead_id?: string;
  recipient_email: string;
  recipient_name?: string;
  company_name?: string;
  detected_website?: string;
  website_status: 'valid_website' | 'unreachable_website' | 'no_website';
  routing_branch: 'has_website' | 'no_website';
  template_name: string;
  sender_id?: string;
  sender_email?: string;
  subject: string;
  rendered_body?: string;
  status: 'Queued' | 'Sent' | 'Failed' | 'Skipped';
  retry_count: number;
  max_retries: number;
  provider_message_id?: string;
  error_reason?: string;
  sent_at?: string;
  created_at: string;
}

export interface EnrollmentItem {
  id: string;
  lead_id: string;
  sequence_id: string;
  lead_name: string;
  lead_phone: string;
  lead_email: string;
  company_name: string;
  lead_stage: string;
  current_step: number;
  status: 'active' | 'paused' | 'replied' | 'completed' | 'stopped' | 'failed';
  next_run_at: string;
  retry_count: number;
  last_error?: string;
}

export interface SequenceLogItem {
  id: string;
  lead_name: string;
  company_name: string;
  channel: 'email' | 'whatsapp';
  sender_email?: string;
  recipient: string;
  subject?: string;
  body_content: string;
  status: string;
  provider_message_id?: string;
  error?: string;
  sent_at: string;
}

export interface TaskItem {
  id: string;
  title: string;
  type: string;
  priority: 'High' | 'Medium' | 'Low';
  due_date: string;
  status: 'Pending' | 'Completed';
  lead_name?: string;
  lead_phone?: string;
}

export interface GooglePlaceResult {
  place_id: string;
  name: string;
  category?: string;
  phone: string;
  address: string;
  city: string;
  rating: number;
  user_ratings_total: number;
  website: string;
  is_already_lead: boolean;
}

export interface DashboardStats {
  totalLeads: number;
  callsToday: number;
  wonDeals: number;
  wonRevenue: number;
  pipelineRevenue: number;
  conversionRate: number;
}

@Injectable({
  providedIn: 'root'
})
export class CrmService {
  // Production SSL reverse proxy endpoint
  private apiUrl = 'https://api.yogkart.com/loomlead/api/v1';

  // In-memory cache synced with backend (starts 100% clean)
  private currentLeads: Lead[] = [];
  private currentTasks: TaskItem[] = [];

  constructor(private http: HttpClient) {}

  /**
   * Fetch all real leads from database
   */
  getLeads(): Observable<Lead[]> {
    return this.http.get<any>(`${this.apiUrl}/leads`).pipe(
      map(res => {
        if (res && res.leads && Array.isArray(res.leads)) {
          this.currentLeads = res.leads.map((l: any) => ({
            id: l.id,
            name: l.name,
            phone: l.phone || '',
            email: l.email || '',
            company_name: l.company_name || 'N/A',
            category: l.category || 'Business & Commercial',
            city: l.city || '',
            notes: l.notes || '',
            import_batch_id: l.import_batch_id || null,
            source: l.source || 'Direct',
            status: l.status || 'New',
            score: l.score || 'Warm',
            score_value: l.score_value !== undefined && l.score_value !== null ? parseInt(l.score_value, 10) : (l.score === 'Hot' ? 85 : (l.score === 'Cold' ? 25 : 55)),
            score_breakdown: l.score_breakdown || null,
            website: l.website || l.normalized_domain || '',
            google_rating: parseFloat(l.google_rating) || 0,
            review_count: parseInt(l.review_count, 10) || 0,
            budget_value: parseFloat(l.budget_value) || 0,
            next_followup_at: l.next_followup_at || 'Not scheduled',
            created_at: l.created_at ? l.created_at.split('T')[0] : '',
            is_dnd: !!l.is_dnd,
            dnd_reason: l.dnd_reason || '',
            sources: Array.isArray(l.sources) ? l.sources : [l.source || 'Direct'],
            last_seen_at: l.last_seen_at || ''
          }));
          return this.currentLeads;
        }
        return [];
      }),
      catchError(() => of(this.currentLeads))
    );
  }

  /**
   * Fetch all real tasks from database
   */
  getTasks(): Observable<TaskItem[]> {
    return this.http.get<any>(`${this.apiUrl}/tasks`).pipe(
      map(res => {
        if (res && res.tasks && Array.isArray(res.tasks)) {
          this.currentTasks = res.tasks.map((t: any) => ({
            id: t.id,
            title: t.title,
            type: t.type || 'Follow-up',
            priority: t.priority || 'Medium',
            due_date: t.due_date ? t.due_date.split('T')[0] : 'Today',
            status: t.status || 'Pending',
            lead_name: t.lead_name || '',
            lead_phone: t.lead_phone || ''
          }));
          return this.currentTasks;
        }
        return [];
      }),
      catchError(() => of(this.currentTasks))
    );
  }

  /**
   * Create a new lead in database
   */
  addLead(lead: Partial<Lead>): Observable<Lead> {
    const payload = {
      name: lead.name || 'New Lead',
      phone: lead.phone || '',
      email: lead.email || '',
      company_name: lead.company_name || lead.name || 'N/A',
      category: lead.category || 'Business & Commercial',
      source: lead.source || 'Manual Entry',
      status: lead.status || 'New',
      score: lead.score || 'Warm',
      budget_value: lead.budget_value || 0
    };

    return this.http.post<any>(`${this.apiUrl}/leads`, payload).pipe(
      map(res => {
        const created: Lead = {
          id: res.lead ? res.lead.id : 'ld_' + Date.now(),
          name: payload.name,
          phone: payload.phone,
          email: payload.email,
          company_name: payload.company_name,
          category: payload.category,
          source: payload.source,
          status: payload.status,
          score: payload.score as any,
          budget_value: payload.budget_value,
          next_followup_at: 'Tomorrow, 10:00 AM',
          created_at: new Date().toISOString().split('T')[0]
        };
        this.currentLeads.unshift(created);
        return created;
      }),
      catchError(() => {
        const fallbackCreated: Lead = {
          id: 'ld_' + Date.now(),
          ...payload,
          score: payload.score as any,
          next_followup_at: 'Tomorrow, 10:00 AM',
          created_at: new Date().toISOString().split('T')[0]
        };
        this.currentLeads.unshift(fallbackCreated);
        return of(fallbackCreated);
      })
    );
  }

  /**
   * Update an existing lead (status, notes, etc.)
   */
  updateLead(id: string, patch: Partial<Lead>): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/leads/${id}`, patch).pipe(
      map(res => res?.lead || null)
    );
  }

  /**
   * Delete lead from database
   */
  deleteLead(id: string): Observable<boolean> {
    return this.http.delete<any>(`${this.apiUrl}/leads/${id}`).pipe(
      map(() => {
        this.currentLeads = this.currentLeads.filter(l => l.id !== id);
        return true;
      }),
      catchError(() => {
        this.currentLeads = this.currentLeads.filter(l => l.id !== id);
        return of(true);
      })
    );
  }

  /**
   * Search real places on Google Maps live
   */
  searchGoogleMaps(query: string, location: string): Observable<GooglePlaceResult[]> {
    return this.http.post<any>(`${this.apiUrl}/google-maps/search`, { query, location }).pipe(
      map(res => {
        if (res && res.results && Array.isArray(res.results)) {
          return res.results;
        }
        return [];
      }),
      catchError(() => of([]))
    );
  }

  /**
   * 1-Click Import Selected Google Maps Places into CRM Database
   */
  importGoogleMapsPlaces(places: GooglePlaceResult[], searchKeyword: string = ''): Observable<{ count: number; leads?: any[]; message?: string }> {
    const payloadPlaces = places.map(p => ({
      ...p,
      search_keyword: searchKeyword || p.category || 'Google Maps'
    }));
    return this.http.post<any>(`${this.apiUrl}/google-maps/import`, { places: payloadPlaces }).pipe(
      tap((res) => {
        const savedLeads = Array.isArray(res?.leads) ? res.leads : [];
        if (savedLeads.length > 0) {
          savedLeads.forEach((l: any) => {
            this.currentLeads.unshift({
              id: l.id,
              name: l.name,
              phone: l.phone || '',
              email: l.email || '',
              company_name: l.company_name || l.name,
              category: l.category || 'Business & Commercial',
              city: l.city || '',
              source: l.source || 'Google Maps',
              sources: Array.isArray(l.sources) ? l.sources : ['Google Maps'],
              score: l.score || 'Warm',
              score_value: l.score_value !== undefined ? parseInt(l.score_value, 10) : 55,
              status: l.status || 'New',
              website: l.website || '',
              google_rating: parseFloat(l.google_rating) || 0,
              review_count: parseInt(l.review_count, 10) || 0,
              budget_value: parseFloat(l.budget_value) || 0,
              next_followup_at: 'Not scheduled',
              created_at: new Date().toISOString().split('T')[0]
            });
          });
        }
      }),
      map(res => ({
        count: res?.imported_count ?? places.length,
        leads: res?.leads || [],
        message: res?.message
      }))
    );
  }

  /**
   * Log phone call outcome
   */
  logCall(leadId: string, outcome: string, durationSeconds: number, notes: string): Observable<any> {
    const payload = {
      lead_id: leadId,
      outcome,
      duration_seconds: durationSeconds,
      notes
    };
    return this.http.post<any>(`${this.apiUrl}/calls`, payload).pipe(
      catchError(() => of({ success: true }))
    );
  }

  /**
   * Get Super Admin Registered Tenants from Database
   */
  getSuperAdminTenants(): Observable<any[]> {
    return this.http.get<any>(`${this.apiUrl}/superadmin/tenants`).pipe(
      map(res => {
        if (res && res.tenants && Array.isArray(res.tenants)) {
          return res.tenants.map((t: any) => ({
            id: t.id,
            name: t.company_name,
            owner: t.owner_name || 'Admin',
            email: t.owner_email || t.email || ('contact@' + t.slug + '.com'),
            plan: t.plan_name || 'Free',
            users: parseInt(t.user_count) || 1,
            leads: parseInt(t.lead_count) || 0,
            expiry: t.expires_at ? t.expires_at.split('T')[0] : '2027-01-01',
            status: t.is_active ? 'Active' : 'Suspended'
          }));
        }
        return [];
      }),
      catchError(() => of([
        { id: '11111111-1111-1111-1111-111111111111', name: 'Apex Realty Group', owner: 'Vikram Mehta', email: 'vikram@apexrealty.com', plan: 'Medium Pro', users: 1, leads: this.currentLeads.length, expiry: '2026-12-31', status: 'Active' }
      ]))
    );
  }

  /**
   * AI Copilot Query Processor
   */
  askAICopilot(prompt: string): Observable<{ message: string; action?: any; suggestions?: string[] }> {
    const p = prompt.toLowerCase();
    if (p.includes('hot') || p.includes('urgent')) {
      return of({
        message: 'Here are your Hot priority leads currently awaiting follow-up today.',
        action: { type: 'FILTER_LEADS', score: 'Hot' },
        suggestions: ['Open Pipeline Kanban', 'Log a call', 'Search Google Maps']
      });
    }

    if (p.includes('google map') || p.includes('scraper') || p.includes('find lead') || p.includes('niche')) {
      return of({
        message: 'Opening Google Maps Lead Discovery page. Trending searches: "Interior Designers in Mumbai", "Dental Clinics in Delhi".',
        action: { type: 'NAVIGATE', route: '/google-maps-leads' },
        suggestions: ['Search Interior Designers in Pune', 'Search Real Estate Agents in Bangalore']
      });
    }

    if (p.includes('call') && (p.includes('task') || p.includes('banao') || p.includes('remind'))) {
      const task: TaskItem = {
        id: 't_' + Date.now(),
        title: prompt.replace(/task banao|create task|remind me to/gi, '').trim() || 'Follow-up with client',
        type: 'Call',
        priority: 'High',
        due_date: 'Tomorrow, 3:00 PM',
        status: 'Pending'
      };
      this.currentTasks.unshift(task);
      return of({
        message: `✅ Task scheduled successfully: "${task.title}" for Tomorrow at 3:00 PM.`,
        action: { type: 'TASK_CREATED', task },
        suggestions: ['View Today\'s Tasks', 'Search Google Maps', 'View Leads']
      });
    }

    return of({
      message: `Aapka request mila: "${prompt}". Aap mujhse bol sakte hain:\n• "Hot leads dikhao"\n• "Google Maps se leads nikaalo"\n• "Client ko call karne ka task banao kal 3 baje"`,
      suggestions: ['Show Hot Leads', 'Find Leads on Google Maps', 'Open Leads']
    });
  }

  // =========================================================================
  // SUPPRESSION / DND (DO NOT DISTURB) API METHODS
  // =========================================================================

  /**
   * Fetch suppression list
   */
  getSuppressionList(search: string = '', type: string = 'All'): Observable<SuppressionEntry[]> {
    return this.http.get<any>(`${this.apiUrl}/suppression`, {
      params: { search, type }
    }).pipe(
      map(res => {
        if (res && res.suppressionList && Array.isArray(res.suppressionList)) {
          return res.suppressionList;
        }
        return [];
      }),
      catchError(() => of([]))
    );
  }

  /**
   * Add new manual/bounce suppression entry
   */
  addSuppression(type: 'phone' | 'email', value: string, reason: string = 'manual'): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/suppression`, { type, value, reason });
  }

  /**
   * Remove entry from suppression list
   */
  removeSuppression(id: string): Observable<boolean> {
    return this.http.delete<any>(`${this.apiUrl}/suppression/${id}`).pipe(
      map(res => !!(res && res.success)),
      catchError(() => of(false))
    );
  }

  /**
   * Check contact eligibility
   */
  canContact(leadId: string, channel: string = 'whatsapp'): Observable<{ allowed: boolean; message?: string; reason?: string }> {
    return this.http.post<any>(`${this.apiUrl}/suppression/can-contact`, { lead_id: leadId, channel }).pipe(
      map(res => ({
        allowed: res && res.canContact,
        message: res && res.details ? res.details.message : '',
        reason: res && res.details ? res.details.reason : ''
      })),
      catchError(err => of({ allowed: false, message: err.error?.message || 'Contact verification failed' }))
    );
  }

  /**
   * Outbound send dispatch with canContact enforcement
   */
  sendOutboundMessage(leadId: string, channel: string = 'whatsapp', message: string = ''): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/suppression/outbound/send`, { lead_id: leadId, channel, message });
  }

  // =========================================================================
  // MULTI-STEP SEQUENCE (DRIP) ENGINE METHODS
  // =========================================================================

  getSequences(): Observable<Sequence[]> {
    return this.http.get<any>(`${this.apiUrl}/sequences`).pipe(
      map(res => (res && res.sequences) ? res.sequences : []),
      catchError(() => of([]))
    );
  }

  getSequence(id: string): Observable<Sequence | null> {
    return this.http.get<any>(`${this.apiUrl}/sequences/${id}`).pipe(
      map(res => (res && res.sequence) ? res.sequence : null),
      catchError(() => of(null))
    );
  }

  createSequence(data: Partial<Sequence>): Observable<Sequence> {
    return this.http.post<any>(`${this.apiUrl}/sequences`, data).pipe(
      map(res => res.sequence)
    );
  }

  updateSequence(id: string, data: Partial<Sequence>): Observable<Sequence> {
    return this.http.put<any>(`${this.apiUrl}/sequences/${id}`, data).pipe(
      map(res => res.sequence)
    );
  }

  deleteSequence(id: string): Observable<boolean> {
    return this.http.delete<any>(`${this.apiUrl}/sequences/${id}`).pipe(
      map(res => !!(res && res.success)),
      catchError(() => of(false))
    );
  }

  addSequenceStep(sequenceId: string, step: SequenceStep): Observable<SequenceStep> {
    return this.http.post<any>(`${this.apiUrl}/sequences/${sequenceId}/steps`, step).pipe(
      map(res => res.step)
    );
  }

  updateSequenceStep(sequenceId: string, stepId: string, step: Partial<SequenceStep>): Observable<SequenceStep> {
    return this.http.put<any>(`${this.apiUrl}/sequences/${sequenceId}/steps/${stepId}`, step).pipe(
      map(res => res.step)
    );
  }

  deleteSequenceStep(sequenceId: string, stepId: string): Observable<boolean> {
    return this.http.delete<any>(`${this.apiUrl}/sequences/${sequenceId}/steps/${stepId}`).pipe(
      map(res => !!(res && res.success)),
      catchError(() => of(false))
    );
  }

  enrollInSequence(sequenceId: string, payload: { lead_id?: string; lead_ids?: string[]; immediate?: boolean }): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/sequences/${sequenceId}/enroll`, payload);
  }

  getSequenceEnrollments(sequenceId: string, status?: string): Observable<EnrollmentItem[]> {
    const params: any = {};
    if (status) params.status = status;
    return this.http.get<any>(`${this.apiUrl}/sequences/${sequenceId}/enrollments`, { params }).pipe(
      map(res => (res && res.enrollments) ? res.enrollments : []),
      catchError(() => of([]))
    );
  }

  getSequenceLogs(sequenceId: string): Observable<SequenceLogItem[]> {
    return this.http.get<any>(`${this.apiUrl}/sequences/${sequenceId}/logs`).pipe(
      map(res => (res && res.logs) ? res.logs : []),
      catchError(() => of([]))
    );
  }

  getSequenceSenders(): Observable<SequenceSender[]> {
    return this.http.get<any>(`${this.apiUrl}/sequences/senders/list`).pipe(
      map(res => (res && res.senders) ? res.senders : []),
      catchError(() => of([]))
    );
  }

  addSequenceSender(sender: Partial<SequenceSender>): Observable<SequenceSender> {
    return this.http.post<any>(`${this.apiUrl}/sequences/senders`, sender).pipe(
      map(res => res.sender)
    );
  }

  deleteSequenceSender(id: string): Observable<boolean> {
    return this.http.delete<any>(`${this.apiUrl}/sequences/senders/${id}`).pipe(
      map(res => !!(res && res.success)),
      catchError(() => of(false))
    );
  }

  triggerSequenceWorker(): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/sequences/worker/trigger`, {});
  }

  // =========================================================================
  // RULE-BASED LEAD SCORING & ENGAGEMENT ENGINE
  // =========================================================================

  getScoringConfig(): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/scoring/config`).pipe(
      map(res => res.config)
    );
  }

  updateScoringConfig(config: any): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/scoring/config`, config).pipe(
      map(res => res.config)
    );
  }

  resetScoringConfig(): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/scoring/config/reset`, {}).pipe(
      map(res => res.config)
    );
  }

  recalculateLeadScores(): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/scoring/recalculate`, {});
  }

  getLeadScoreBreakdown(leadId: string): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/scoring/leads/${leadId}/breakdown`).pipe(
      map(res => res)
    );
  }

  recordEngagement(leadId: string, type: 'whatsapp_reply' | 'email_open' | 'email_click'): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/scoring/events/engagement`, { lead_id: leadId, type });
  }

  // =========================================================================
  // INTEGRATIONS & PUBLIC API / WEBHOOKS
  // =========================================================================

  getApiKeys(): Observable<ApiKeyItem[]> {
    return this.http.get<any>(`${this.apiUrl}/integrations/keys`).pipe(
      map(res => (res && res.keys) ? res.keys : []),
      catchError(() => of([]))
    );
  }

  createApiKey(name: string, scopes: string[]): Observable<ApiKeyItem> {
    return this.http.post<any>(`${this.apiUrl}/integrations/keys`, { name, scopes }).pipe(
      map(res => res.key)
    );
  }

  revokeApiKey(id: string): Observable<boolean> {
    return this.http.delete<any>(`${this.apiUrl}/integrations/keys/${id}`).pipe(
      map(res => !!(res && res.success)),
      catchError(() => of(false))
    );
  }

  getWebhookSubscriptions(): Observable<WebhookSubscriptionItem[]> {
    return this.http.get<any>(`${this.apiUrl}/integrations/webhooks`).pipe(
      map(res => (res && res.subscriptions) ? res.subscriptions : []),
      catchError(() => of([]))
    );
  }

  createWebhookSubscription(sub: { url: string; events: string[]; description?: string }): Observable<WebhookSubscriptionItem> {
    return this.http.post<any>(`${this.apiUrl}/integrations/webhooks`, sub).pipe(
      map(res => res.subscription)
    );
  }

  deleteWebhookSubscription(id: string): Observable<boolean> {
    return this.http.delete<any>(`${this.apiUrl}/integrations/webhooks/${id}`).pipe(
      map(res => !!(res && res.success)),
      catchError(() => of(false))
    );
  }

  toggleWebhookSubscription(id: string, isActive: boolean): Observable<any> {
    return this.http.patch<any>(`${this.apiUrl}/integrations/webhooks/${id}/toggle`, { is_active: isActive });
  }

  getWebhookDeliveries(status?: string, event?: string): Observable<WebhookDeliveryItem[]> {
    const params: any = {};
    if (status && status !== 'All') params.status = status;
    if (event && event !== 'All') params.event = event;
    return this.http.get<any>(`${this.apiUrl}/integrations/deliveries`, { params }).pipe(
      map(res => (res && res.deliveries) ? res.deliveries : []),
      catchError(() => of([]))
    );
  }

  resendWebhookDelivery(deliveryId: string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/integrations/deliveries/${deliveryId}/resend`, {});
  }

  triggerTestWebhook(event?: string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/integrations/webhooks/test`, { event });
  }

  // =========================================================================
  // AUTOMATED EMAIL OUTREACH CAMPAIGNS (MULTI-SENDER + WEBSITE ROUTING)
  // =========================================================================

  getEmailSenders(): Observable<EmailSenderAccount[]> {
    return this.http.get<any>(`${this.apiUrl}/email-campaigns/senders`).pipe(
      map(res => (res && res.senders) ? res.senders : []),
      catchError(() => of([]))
    );
  }

  createEmailSender(payload: any): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/email-campaigns/senders`, payload);
  }

  updateEmailSender(id: string, payload: any): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/email-campaigns/senders/${id}`, payload);
  }

  deleteEmailSender(id: string): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/email-campaigns/senders/${id}`);
  }

  testEmailSender(id: string, testRecipient?: string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/email-campaigns/senders/${id}/test`, {
      test_recipient: testRecipient || ''
    });
  }

  getEmailTemplates(): Observable<EmailCampaignTemplate[]> {
    return this.http.get<any>(`${this.apiUrl}/email-campaigns/templates`).pipe(
      map(res => (res && res.templates) ? res.templates : []),
      catchError(() => of([]))
    );
  }

  updateEmailTemplate(branchKey: 'has_website' | 'no_website', payload: { name: string; subject: string; body_html: string }): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/email-campaigns/templates/${branchKey}`, payload);
  }

  resetEmailTemplate(branchKey: 'has_website' | 'no_website'): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/email-campaigns/templates/${branchKey}/reset`, {});
  }

  dryRunEmailCampaign(payload: any): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/email-campaigns/dry-run`, payload);
  }

  launchEmailCampaign(payload: any): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/email-campaigns/launch`, payload);
  }

  getEmailCampaigns(): Observable<EmailCampaignItem[]> {
    return this.http.get<any>(`${this.apiUrl}/email-campaigns/campaigns`).pipe(
      map(res => (res && res.campaigns) ? res.campaigns : []),
      catchError(() => of([]))
    );
  }

  pauseEmailCampaign(id: string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/email-campaigns/campaigns/${id}/pause`, {});
  }

  resumeEmailCampaign(id: string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/email-campaigns/campaigns/${id}/resume`, {});
  }

  retryFailedEmailCampaign(id: string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/email-campaigns/campaigns/${id}/retry-failed`, {});
  }

  runEmailWorkerNow(): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/email-campaigns/worker/run`, {});
  }

  getEmailOutreachLogs(filters: { campaign_id?: string; status?: string; branch?: string; search?: string } = {}): Observable<EmailOutreachLogItem[]> {
    const params: any = {};
    if (filters.campaign_id && filters.campaign_id !== 'All') params.campaign_id = filters.campaign_id;
    if (filters.status && filters.status !== 'All') params.status = filters.status;
    if (filters.branch && filters.branch !== 'All') params.branch = filters.branch;
    if (filters.search && filters.search.trim()) params.search = filters.search.trim();
    return this.http.get<any>(`${this.apiUrl}/email-campaigns/logs`, { params }).pipe(
      map(res => (res && res.logs) ? res.logs : []),
      catchError(() => of([]))
    );
  }
}
