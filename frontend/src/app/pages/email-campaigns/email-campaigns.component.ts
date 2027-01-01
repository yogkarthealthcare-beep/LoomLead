import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import {
  CrmService,
  EmailSenderAccount,
  EmailCampaignTemplate,
  EmailDryRunItem,
  EmailCampaignItem,
  EmailOutreachLogItem
} from '../../services/crm.service';
import { AuthService } from '../../services/auth.service';
import {
  TabGlideDirective,
  ToggleSquashDirective,
  MagneticDirective,
  ProgressButtonComponent,
  ProgressButtonState,
  HoldConfirmButtonComponent,
  PaginatePipe,
  TablePaginationComponent
} from '../../shared/motion';

@Component({
  selector: 'app-email-campaigns',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    TabGlideDirective,
    ToggleSquashDirective,
    MagneticDirective,
    ProgressButtonComponent,
    HoldConfirmButtonComponent,
    PaginatePipe,
    TablePaginationComponent
  ],
  templateUrl: './email-campaigns.component.html'
})
export class EmailCampaignsComponent implements OnInit {
  private crmService = inject(CrmService);
  private authService = inject(AuthService);
  private sanitizer = inject(DomSanitizer);

  activeTab: 'runner' | 'senders' | 'templates' | 'logs' = 'runner';

  // Data Collections
  senders: EmailSenderAccount[] = [];
  templates: EmailCampaignTemplate[] = [];
  campaigns: EmailCampaignItem[] = [];
  logs: EmailOutreachLogItem[] = [];

  // Loading & Toast
  isLoading = false;
  toastMessage = '';
  toastType: 'success' | 'danger' | 'info' | 'warning' = 'success';

  // Pagination
  dryRunPage = 1;
  campaignsPage = 1;
  logsPage = 1;

  // Runner / Campaign Form
  campaignForm = {
    name: `Smart Outreach ${new Date().toLocaleDateString()}`,
    sender_mode: 'explicit' as 'explicit' | 'round_robin',
    sender_id: '',
    fallback_enabled: false,
    source_filter: 'All',
    status_filter: 'All',
    batch_limit: 50,
    delay_seconds: 3,
    website_check_live: false,
    allow_resend: false,
    schedule_enabled: false,
    scheduled_at: ''
  };

  dryRunBtnState: ProgressButtonState = 'idle';
  launchBtnState: ProgressButtonState = 'idle';
  workerBtnState: ProgressButtonState = 'idle';
  dryRunResult: { summary: any; senderInfo: any; items: EmailDryRunItem[] } | null = null;

  // Sender Modal
  showSenderModal = false;
  editingSenderId: string | null = null;
  senderForm: any = {
    sender_name: '',
    email: '',
    provider: 'smtp',
    smtp_host: 'smtp.gmail.com',
    smtp_port: 587,
    smtp_secure: false,
    smtp_user: '',
    api_endpoint: '',
    secret_source: 'encrypted',
    secret_key: '',
    secret_env_key: '',
    daily_limit: 100,
    is_active: true
  };
  senderModalError = '';
  isSavingSender = false;

  // Test Sender Modal
  showTestSenderModal = false;
  testingSender: EmailSenderAccount | null = null;
  testRecipientEmail = '';
  isTestingSender = false;
  testResultMsg = '';
  testResultOk = false;

  // Template Editors
  branchATemplate: EmailCampaignTemplate = { branch_key: 'has_website', name: 'Growth, UI & Marketing Pitch', subject: '', body_html: '' };
  branchBTemplate: EmailCampaignTemplate = { branch_key: 'no_website', name: 'Web Development & Digital Launch Pitch', subject: '', body_html: '' };
  activeTemplateBranch: 'has_website' | 'no_website' = 'has_website';
  isSavingTemplate = false;
  templateTokens = ['{{company_name}}', '{{contact_name}}', '{{website}}', '{{sender_name}}', '{{city}}', '{{category}}'];

  // Audit Logs Filters & Email Preview Modal
  logFilters = {
    campaign_id: 'All',
    status: 'All',
    branch: 'All',
    search: ''
  };
  previewEmailItem: { subject: string; recipient_email: string; template_name: string; sender_email?: string; rendered_body: string; detected_website?: string | null; website_status?: string; error_reason?: string | null } | null = null;

  ngOnInit(): void {
    this.loadAll();
  }

  get activeSenders(): EmailSenderAccount[] {
    return this.senders.filter(s => s.is_active);
  }

  get sentLogsCount(): number {
    return this.logs.filter(l => l.status === 'Sent').length;
  }

  get queuedLogsCount(): number {
    return this.logs.filter(l => l.status === 'Queued').length;
  }

  get failedLogsCount(): number {
    return this.logs.filter(l => l.status === 'Failed').length;
  }

  get skippedLogsCount(): number {
    return this.logs.filter(l => l.status === 'Skipped').length;
  }

  get currentEditingTemplate(): EmailCampaignTemplate {
    return this.activeTemplateBranch === 'has_website' ? this.branchATemplate : this.branchBTemplate;
  }

  showToast(msg: string, type: 'success' | 'danger' | 'info' | 'warning' = 'success'): void {
    this.toastMessage = msg;
    this.toastType = type;
    setTimeout(() => {
      if (this.toastMessage === msg) this.toastMessage = '';
    }, 5500);
  }

  private handleError(err: any, fallback: string): void {
    if (err?.status === 403 && err?.error?.is_demo_locked) {
      this.authService.triggerDemoLock('Automated Email Campaigns');
      return;
    }
    this.showToast(err?.error?.message || fallback, 'danger');
  }

  loadAll(): void {
    this.isLoading = true;
    this.crmService.getEmailSenders().subscribe(list => {
      this.senders = list;
      const firstActive = list.find(s => s.is_active);
      if (!this.campaignForm.sender_id && firstActive) {
        this.campaignForm.sender_id = firstActive.id;
      }
      this.isLoading = false;
    });

    this.crmService.getEmailTemplates().subscribe(tpls => {
      this.templates = tpls;
      const a = tpls.find(t => t.branch_key === 'has_website');
      const b = tpls.find(t => t.branch_key === 'no_website');
      if (a) this.branchATemplate = { ...a };
      if (b) this.branchBTemplate = { ...b };
    });

    this.crmService.getEmailCampaigns().subscribe(c => {
      this.campaigns = c;
    });

    this.loadLogs();
  }

  loadLogs(): void {
    this.crmService.getEmailOutreachLogs(this.logFilters).subscribe(rows => {
      this.logs = rows;
    });
  }

  // =====================================================================
  // CAMPAIGN DRY-RUN & LAUNCH
  // =====================================================================

  runDryRun(): void {
    if (this.campaignForm.sender_mode === 'explicit' && !this.campaignForm.sender_id) {
      this.showToast('Please select a "Send From" sender email account first (or add one in the Sender Accounts tab).', 'warning');
      return;
    }

    this.dryRunBtnState = 'loading';
    this.crmService.dryRunEmailCampaign({
      ...this.campaignForm
    }).subscribe({
      next: (res) => {
        this.dryRunBtnState = 'success';
        this.dryRunResult = {
          summary: res.summary,
          senderInfo: res.senderInfo,
          items: res.items || []
        };
        this.dryRunPage = 1;
        this.showToast(`Dry-Run Ready: ${res.summary.eligibleCount} eligible (${res.summary.branchACount} Website Exists, ${res.summary.branchBCount} No Website), ${res.summary.skippedCount} skipped.`, 'info');
        setTimeout(() => { this.dryRunBtnState = 'idle'; }, 1800);
      },
      error: (err) => {
        this.dryRunBtnState = 'error';
        this.handleError(err, 'Dry-run preview failed.');
        setTimeout(() => { this.dryRunBtnState = 'idle'; }, 2000);
      }
    });
  }

  launchCampaign(): void {
    if (this.campaignForm.sender_mode === 'explicit' && !this.campaignForm.sender_id) {
      this.showToast('Mandatory "Send From" sender email ID must be selected before launching.', 'warning');
      return;
    }

    this.launchBtnState = 'loading';
    const payload = {
      ...this.campaignForm,
      scheduled_at: this.campaignForm.schedule_enabled && this.campaignForm.scheduled_at
        ? new Date(this.campaignForm.scheduled_at).toISOString()
        : null
    };

    this.crmService.launchEmailCampaign(payload).subscribe({
      next: (res) => {
        this.launchBtnState = 'success';
        this.showToast(`Campaign "${res.campaign?.name}" launched! ${res.summary?.eligibleCount || 0} queued, ${res.summary?.skippedCount || 0} skipped.`, 'success');
        this.loadAll();
        setTimeout(() => { this.launchBtnState = 'idle'; }, 2200);
      },
      error: (err) => {
        this.launchBtnState = 'error';
        this.handleError(err, 'Failed to launch email campaign.');
        setTimeout(() => { this.launchBtnState = 'idle'; }, 2200);
      }
    });
  }

  triggerWorkerNow(): void {
    this.workerBtnState = 'loading';
    this.crmService.runEmailWorkerNow().subscribe({
      next: (res) => {
        this.workerBtnState = 'success';
        const r = res?.result || {};
        this.showToast(`Worker pass complete: ${r.sent || 0} sent, ${r.retried || 0} retried, ${r.skipped || 0} skipped.`, 'info');
        this.loadAll();
        setTimeout(() => { this.workerBtnState = 'idle'; }, 2000);
      },
      error: (err) => {
        this.workerBtnState = 'error';
        this.handleError(err, 'Worker run failed.');
        setTimeout(() => { this.workerBtnState = 'idle'; }, 2000);
      }
    });
  }

  pauseCampaign(c: EmailCampaignItem): void {
    this.crmService.pauseEmailCampaign(c.id).subscribe({
      next: () => {
        this.showToast(`Campaign "${c.name}" paused.`, 'info');
        this.loadAll();
      },
      error: (err) => this.handleError(err, 'Failed to pause campaign.')
    });
  }

  resumeCampaign(c: EmailCampaignItem): void {
    this.crmService.resumeEmailCampaign(c.id).subscribe({
      next: () => {
        this.showToast(`Campaign "${c.name}" resumed.`, 'success');
        this.loadAll();
      },
      error: (err) => this.handleError(err, 'Failed to resume campaign.')
    });
  }

  retryFailed(c: EmailCampaignItem): void {
    this.crmService.retryFailedEmailCampaign(c.id).subscribe({
      next: (res) => {
        this.showToast(`Re-queued ${res.requeued || 0} failed emails for "${c.name}".`, 'success');
        this.loadAll();
      },
      error: (err) => this.handleError(err, 'Failed to retry failed logs.')
    });
  }

  // =====================================================================
  // MULTI-SENDER ACCOUNT MODAL & ACTIONS
  // =====================================================================

  openAddSenderModal(): void {
    this.editingSenderId = null;
    this.senderModalError = '';
    this.senderForm = {
      sender_name: '',
      email: '',
      provider: 'smtp',
      smtp_host: 'smtp.gmail.com',
      smtp_port: 587,
      smtp_secure: false,
      smtp_user: '',
      api_endpoint: '',
      secret_source: 'encrypted',
      secret_key: '',
      secret_env_key: '',
      daily_limit: 100,
      is_active: true
    };
    this.showSenderModal = true;
  }

  openEditSenderModal(sender: EmailSenderAccount): void {
    this.editingSenderId = sender.id;
    this.senderModalError = '';
    this.senderForm = {
      sender_name: sender.sender_name,
      email: sender.email,
      provider: sender.provider,
      smtp_host: sender.smtp_host || '',
      smtp_port: sender.smtp_port || 587,
      smtp_secure: !!sender.smtp_secure,
      smtp_user: sender.smtp_user || sender.email,
      api_endpoint: sender.api_endpoint || '',
      secret_source: sender.secret_source || 'encrypted',
      secret_key: '',
      secret_env_key: sender.secret_env_key || '',
      daily_limit: sender.daily_limit || 100,
      is_active: sender.is_active
    };
    this.showSenderModal = true;
  }

  onProviderChange(): void {
    if (this.senderForm.provider === 'gmail_smtp') {
      this.senderForm.smtp_host = 'smtp.gmail.com';
      this.senderForm.smtp_port = 587;
      this.senderForm.smtp_secure = false;
    }
  }

  saveSender(): void {
    this.senderModalError = '';
    this.isSavingSender = true;

    const obs = this.editingSenderId
      ? this.crmService.updateEmailSender(this.editingSenderId, this.senderForm)
      : this.crmService.createEmailSender(this.senderForm);

    obs.subscribe({
      next: () => {
        this.isSavingSender = false;
        this.showSenderModal = false;
        this.showToast(this.editingSenderId ? 'Sender account updated.' : 'Sender account added & secret encrypted cleanly.', 'success');
        this.loadAll();
      },
      error: (err) => {
        this.isSavingSender = false;
        if (err?.status === 403 && err?.error?.is_demo_locked) {
          this.showSenderModal = false;
          this.authService.triggerDemoLock('Sender Accounts & Secret Vault');
          return;
        }
        this.senderModalError = err?.error?.message || 'Failed to save sender account.';
      }
    });
  }

  toggleSenderActive(sender: EmailSenderAccount): void {
    this.crmService.updateEmailSender(sender.id, { is_active: !sender.is_active }).subscribe({
      next: () => {
        sender.is_active = !sender.is_active;
        this.showToast(`${sender.email} is now ${sender.is_active ? 'Enabled' : 'Disabled'}.`, 'info');
      },
      error: (err) => this.handleError(err, 'Failed to update sender status.')
    });
  }

  deleteSender(sender: EmailSenderAccount): void {
    this.crmService.deleteEmailSender(sender.id).subscribe({
      next: () => {
        this.showToast(`Removed sender ${sender.email}.`, 'info');
        if (this.campaignForm.sender_id === sender.id) {
          this.campaignForm.sender_id = '';
        }
        this.loadAll();
      },
      error: (err) => this.handleError(err, 'Failed to delete sender.')
    });
  }

  openTestSenderModal(sender: EmailSenderAccount): void {
    this.testingSender = sender;
    this.testRecipientEmail = '';
    this.testResultMsg = '';
    this.testResultOk = false;
    this.showTestSenderModal = true;
  }

  runSenderTest(): void {
    if (!this.testingSender) return;
    this.isTestingSender = true;
    this.testResultMsg = '';
    this.crmService.testEmailSender(this.testingSender.id, this.testRecipientEmail).subscribe({
      next: (res) => {
        this.isTestingSender = false;
        this.testResultOk = true;
        this.testResultMsg = res?.message || 'Sender connection verified successfully!';
        this.loadAll();
      },
      error: (err) => {
        this.isTestingSender = false;
        this.testResultOk = false;
        if (err?.status === 403 && err?.error?.is_demo_locked) {
          this.showTestSenderModal = false;
          this.authService.triggerDemoLock('Test Email Sender');
          return;
        }
        this.testResultMsg = err?.error?.message || 'Connection test failed.';
      }
    });
  }

  // =====================================================================
  // TEMPLATE EDITORS
  // =====================================================================

  insertToken(token: string): void {
    const tpl = this.currentEditingTemplate;
    tpl.body_html = (tpl.body_html || '') + ' ' + token;
  }

  saveCurrentTemplate(): void {
    const tpl = this.currentEditingTemplate;
    this.isSavingTemplate = true;
    this.crmService.updateEmailTemplate(tpl.branch_key, {
      name: tpl.name,
      subject: tpl.subject,
      body_html: tpl.body_html
    }).subscribe({
      next: (res) => {
        this.isSavingTemplate = false;
        if (res?.template) {
          if (tpl.branch_key === 'has_website') this.branchATemplate = res.template;
          else this.branchBTemplate = res.template;
        }
        this.showToast(`Saved "${tpl.name}" template!`, 'success');
      },
      error: (err) => {
        this.isSavingTemplate = false;
        this.handleError(err, 'Failed to save template.');
      }
    });
  }

  resetCurrentTemplate(): void {
    const key = this.activeTemplateBranch;
    this.crmService.resetEmailTemplate(key).subscribe({
      next: (res) => {
        if (res?.template) {
          if (key === 'has_website') this.branchATemplate = res.template;
          else this.branchBTemplate = res.template;
        }
        this.showToast('Template restored to default copy.', 'info');
      },
      error: (err) => this.handleError(err, 'Failed to reset template.')
    });
  }

  renderSampleTemplatePreview(): SafeHtml {
    const tpl = this.currentEditingTemplate;
    const isBranchA = tpl.branch_key === 'has_website';
    const sampleWebsite = isBranchA ? 'https://acme-studio.in' : '';
    const sender = this.activeSenders[0];
    let html = String(tpl.body_html || '')
      .replace(/\{\{company_name\}\}/gi, 'Acme Solutions Pvt Ltd')
      .replace(/\{\{contact_name\}\}/gi, 'Rahul Verma')
      .replace(/\{\{name\}\}/gi, 'Rahul Verma')
      .replace(/\{\{website\}\}/gi, sampleWebsite)
      .replace(/\{\{sender_name\}\}/gi, sender?.sender_name || 'YogTeck Growth Team')
      .replace(/\{\{sender_email\}\}/gi, sender?.email || 'growth@yogteck.com')
      .replace(/\{\{city\}\}/gi, 'Mumbai')
      .replace(/\{\{category\}\}/gi, 'B2B Services')
      .replace(/\{\{unsubscribe_note\}\}/gi, 'Reply "UNSUBSCRIBE" or "STOP" anytime to opt out.');
    return this.sanitizer.bypassSecurityTrustHtml(html);
  }

  getSafeHtml(html: string): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(html || '');
  }

  openPreviewModal(item: any): void {
    this.previewEmailItem = {
      subject: item.subject,
      recipient_email: item.recipient_email,
      template_name: item.template_name,
      sender_email: item.sender_email,
      rendered_body: item.rendered_body || '',
      detected_website: item.detected_website,
      website_status: item.website_status,
      error_reason: item.error_reason
    };
  }
}
