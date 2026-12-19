import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import {
  WhatsappOutreachService,
  WhatsappChatbotTemplate,
  WhatsappCommunity,
  WhatsappOutreachContact,
  ChatbotMenuOption
} from '../../services/whatsapp-outreach.service';
import { AuthService } from '../../services/auth.service';

interface QueueContactState extends WhatsappOutreachContact {
  sent?: boolean;
  copied?: boolean;
  converted?: boolean;
}

@Component({
  selector: 'app-whatsapp-chatbot-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './whatsapp-chatbot-modal.component.html'
})
export class WhatsappChatbotModalComponent implements OnInit, OnDestroy {
  isOpen: boolean = false;
  activeTab: 'sender' | 'community' = 'sender';

  contacts: QueueContactState[] = [];
  activeIndex: number = 0;

  templates: WhatsappChatbotTemplate[] = [];
  selectedTemplateId: string = 'auto';
  autoMatchCategory: boolean = true;

  // Live editable fields
  customFlowBlueprint: string = '';
  customMessageTemplate: string = '';
  customMenuOptions: ChatbotMenuOption[] = [];

  // Community assignment tab state
  communities: WhatsappCommunity[] = [];
  selectedCommunityId: string = '';
  newCommunityName: string = '';
  newCommunityCategory: string = 'Pharma & Medical';
  newCommunityDesc: string = '';
  communityStatusToast: string = '';
  isSavingCommunity: boolean = false;

  // Feedback
  actionToast: string = '';
  activeCommunityContextName: string | null = null;
  activeCommunityContextId: string | null = null;

  // AI Customizer & Project Conversion state
  aiGoalPrompt: string = '';
  isAiGenerating: boolean = false;
  showConvertPanel: boolean = false;
  isConvertingProject: boolean = false;
  projectForm = {
    project_type: 'Website Maintenance & AMC',
    stage: 'Qualified',
    budget_value: 6999,
    requirements_notes: ''
  };

  private sub?: Subscription;

  constructor(
    public waService: WhatsappOutreachService,
    public authService: AuthService
  ) {}

  ngOnInit(): void {
    this.sub = this.waService.launcher$.subscribe(state => {
      this.isOpen = state.isOpen;
      if (state.isOpen) {
        this.activeTab = state.initialTab || 'sender';
        this.contacts = (state.contacts || []).map(c => ({ ...c, sent: false, copied: false }));
        this.activeIndex = 0;
        this.activeCommunityContextId = state.communityId || null;
        this.activeCommunityContextName = state.communityName || null;
        this.actionToast = '';
        this.communityStatusToast = '';
        this.loadTemplatesAndCommunities();
      }
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  loadTemplatesAndCommunities(): void {
    this.waService.getTemplates().subscribe(tpls => {
      this.templates = tpls || [];
      this.applyTemplateForCurrentContact();
    });

    this.waService.getCommunities().subscribe(comms => {
      this.communities = comms || [];
      if (this.communities.length > 0 && !this.selectedCommunityId) {
        this.selectedCommunityId = this.communities[0].id;
      }
    });
  }

  get currentContact(): QueueContactState | null {
    return this.contacts[this.activeIndex] || null;
  }

  get sentCount(): number {
    return this.contacts.filter(c => c.sent).length;
  }

  onTemplateSelectChange(): void {
    this.autoMatchCategory = this.selectedTemplateId === 'auto';
    this.applyTemplateForCurrentContact();
  }

  applyTemplateForCurrentContact(): void {
    if (!this.templates.length) return;
    let tpl: WhatsappChatbotTemplate | undefined;
    const hasWebsite = this.currentHasWebsite;
    const desiredMode = hasWebsite ? 'has_website' : 'no_website';

    if (this.autoMatchCategory && this.currentContact) {
      const cat = (this.currentContact.category || '').toLowerCase();
      tpl = this.templates.find(t => {
        if (t.target_website_mode !== desiredMode) return false;
        const keywords = (t.category_match || '').toLowerCase().split(/[/,&]+/).map(s => s.trim()).filter(Boolean);
        return keywords.some(k => !['all', 'existing website'].includes(k) && cat.includes(k));
      });
      if (!tpl && hasWebsite) {
        tpl = this.templates.find(t => t.target_website_mode === 'has_website');
      }
      if (!tpl) {
        tpl = this.templates.find(t => {
          const keywords = (t.category_match || '').toLowerCase().split(/[/,&]+/).map(s => s.trim()).filter(Boolean);
          return keywords.some(k => !['all', 'existing website'].includes(k) && cat.includes(k));
        });
      }
    } else if (this.selectedTemplateId !== 'auto') {
      tpl = this.templates.find(t => t.id === this.selectedTemplateId);
    }

    if (!tpl) {
      tpl = this.templates.find(t => t.category_match === 'All') || this.templates[0];
    }

    if (tpl) {
      this.customFlowBlueprint = tpl.website_flow_blueprint;
      this.customMessageTemplate = tpl.message_template;
      this.customMenuOptions = JSON.parse(JSON.stringify(tpl.chatbot_menu_json || []));
    }
  }

  get currentHasWebsite(): boolean {
    const w = this.currentContact?.website;
    return Boolean(w && String(w).trim() && w !== 'N/A');
  }

  get currentDomainName(): string {
    return this.currentHasWebsite ? this.waService.extractDomainName(this.currentContact?.website) : '';
  }

  selectContactIndex(idx: number): void {
    this.activeIndex = idx;
    this.showConvertPanel = false;
    if (this.autoMatchCategory) {
      this.applyTemplateForCurrentContact();
    }
  }

  aiCustomizeForCurrent(): void {
    if (!this.currentContact) return;
    this.isAiGenerating = true;
    this.waService.aiCustomizePitch(this.currentContact, this.aiGoalPrompt).subscribe({
      next: (res) => {
        this.isAiGenerating = false;
        if (res?.website_flow_blueprint) this.customFlowBlueprint = res.website_flow_blueprint;
        if (res?.message_template) this.customMessageTemplate = res.message_template;
        if (Array.isArray(res?.chatbot_menu_json)) this.customMenuOptions = res.chatbot_menu_json;
        this.actionToast = `✨ AI customized pitch for ${this.currentContact?.business_name} (${this.currentHasWebsite ? 'Existing Website: ' + this.currentDomainName : 'New Website Pitch'})!`;
      },
      error: () => {
        this.isAiGenerating = false;
      }
    });
  }

  openConvertToProjectPanel(): void {
    if (!this.currentContact) return;
    this.projectForm = {
      project_type: this.currentHasWebsite ? 'Website Maintenance, Domain & Changes' : 'New Website Development',
      stage: 'Qualified',
      budget_value: this.currentHasWebsite ? 5999 : 8999,
      requirements_notes: ''
    };
    this.showConvertPanel = !this.showConvertPanel;
  }

  confirmConvertToProject(): void {
    if (!this.currentContact) return;
    if (this.authService.isDemo()) {
      this.authService.triggerDemoLock('Convert Agreed Customer to Project');
      return;
    }

    this.isConvertingProject = true;
    this.waService.convertToProject({
      lead_id: this.currentContact.lead_id || null,
      community_id: this.activeCommunityContextId,
      business_name: this.currentContact.business_name,
      phone: this.currentContact.phone,
      category: this.currentContact.category || 'Business',
      city: this.currentContact.city || '',
      website: this.currentContact.website || '',
      project_type: this.projectForm.project_type,
      stage: this.projectForm.stage,
      budget_value: Number(this.projectForm.budget_value) || 0,
      requirements_notes: this.projectForm.requirements_notes
    }).subscribe({
      next: (res) => {
        this.isConvertingProject = false;
        this.showConvertPanel = false;
        if (this.currentContact) this.currentContact.converted = true;
        this.actionToast = `🎉 ${res.message || 'Project converted & kickoff task created in CRM!'}`;
      },
      error: (err) => {
        this.isConvertingProject = false;
        this.actionToast = err?.error?.message || 'Failed to convert to project.';
      }
    });
  }

  get renderedMessage(): string {
    if (!this.currentContact) return '';
    return this.waService.renderMessagePreview(
      this.currentContact,
      this.customMessageTemplate,
      this.customFlowBlueprint,
      this.customMenuOptions
    );
  }

  addChatbotOption(): void {
    const nextKey = String(this.customMenuOptions.length + 1);
    this.customMenuOptions.push({
      key: nextKey,
      label: 'Custom Option',
      reply: 'Thank you for replying! Our team will share details shortly.'
    });
  }

  removeChatbotOption(idx: number): void {
    this.customMenuOptions.splice(idx, 1);
  }

  sendCurrentOnWhatsapp(mode: 'web' | 'wame' = 'web', advanceNext: boolean = true): void {
    const contact = this.currentContact;
    if (!contact) return;

    if (this.authService.isDemo()) {
      this.authService.triggerDemoLock('WhatsApp Zero-API Automation Sender');
      return;
    }

    if (contact.is_dnd) {
      this.actionToast = `🛑 "${contact.business_name}" DND/Suppression list mein hai — skipped!`;
      return;
    }

    const message = this.renderedMessage;
    const urls = this.waService.buildWhatsappUrls(contact.phone, message);
    const targetUrl = mode === 'wame' ? urls.waMeUrl : urls.webUrl;

    if (!targetUrl) {
      this.actionToast = 'Valid phone number nahi mila.';
      return;
    }

    // Open WhatsApp Web / wa.me directly without external paid API
    this.waService.launchWhatsappWindow(targetUrl);
    contact.sent = true;

    // Log outreach to PostgreSQL
    this.waService.logSend({
      community_id: this.activeCommunityContextId,
      lead_id: contact.lead_id || null,
      business_name: contact.business_name,
      phone: contact.phone,
      category: contact.category || 'Business',
      rendered_message: message,
      launch_method: mode === 'wame' ? 'wa_me' : 'whatsapp_web',
      status: 'launched'
    }).subscribe();

    this.actionToast = `✅ WhatsApp launched for "${contact.business_name}" (${contact.phone})!`;

    if (advanceNext && this.activeIndex < this.contacts.length - 1) {
      setTimeout(() => {
        this.selectContactIndex(this.activeIndex + 1);
      }, 350);
    }
  }

  copyCurrentMessage(): void {
    if (!this.currentContact) return;
    navigator.clipboard?.writeText(this.renderedMessage);
    this.currentContact.copied = true;
    this.actionToast = `📋 Message copied for ${this.currentContact.business_name}!`;
    setTimeout(() => {
      if (this.currentContact) this.currentContact.copied = false;
    }, 2000);
  }

  saveCurrentTemplateAsPreset(): void {
    if (this.authService.isDemo()) {
      this.authService.triggerDemoLock('Save Custom Chatbot Template');
      return;
    }
    const catName = this.currentContact?.category || 'Custom Business';
    const name = prompt('Enter preset name for this customized Chatbot & Website Flow:', `${catName} Website Pitch`);
    if (!name || !name.trim()) return;

    this.waService.createTemplate({
      name: name.trim(),
      category_match: catName,
      website_flow_blueprint: this.customFlowBlueprint,
      message_template: this.customMessageTemplate,
      chatbot_menu_json: this.customMenuOptions
    }).subscribe({
      next: (created) => {
        this.templates.push(created);
        this.selectedTemplateId = created.id || 'auto';
        this.autoMatchCategory = false;
        this.actionToast = `💾 Saved custom template "${created.name}"!`;
      },
      error: (err) => {
        this.actionToast = err?.error?.message || 'Could not save template.';
      }
    });
  }

  // =========================================================================
  // COMMUNITY TAB ACTIONS
  // =========================================================================

  createAndAddToCommunity(): void {
    if (this.authService.isDemo()) {
      this.authService.triggerDemoLock('Create WhatsApp Community');
      return;
    }
    if (!this.newCommunityName.trim()) {
      this.communityStatusToast = 'Please enter a Community name (e.g. Pharma Community).';
      return;
    }

    this.isSavingCommunity = true;
    this.waService.createCommunity({
      name: this.newCommunityName.trim(),
      category_tag: this.newCommunityCategory.trim() || 'General',
      description: this.newCommunityDesc.trim(),
      default_message: this.customMessageTemplate
    }).subscribe({
      next: (comm) => {
        this.communities.unshift(comm);
        this.selectedCommunityId = comm.id;
        this.newCommunityName = '';
        this.newCommunityDesc = '';
        this.addSelectedContactsToCommunity(comm.id);
      },
      error: (err) => {
        this.isSavingCommunity = false;
        this.communityStatusToast = err?.error?.message || 'Failed to create community.';
      }
    });
  }

  addSelectedContactsToCommunity(targetCommunityId?: string): void {
    if (this.authService.isDemo()) {
      this.authService.triggerDemoLock('Add Contacts to WhatsApp Community');
      return;
    }
    const commId = targetCommunityId || this.selectedCommunityId;
    if (!commId) {
      this.communityStatusToast = 'Please select or create a community first.';
      return;
    }

    this.isSavingCommunity = true;
    this.waService.addMembersToCommunity(commId, this.contacts).subscribe({
      next: (res) => {
        this.isSavingCommunity = false;
        this.communityStatusToast = `✅ ${res.message}`;
        this.waService.getCommunities().subscribe(c => (this.communities = c));
      },
      error: (err) => {
        this.isSavingCommunity = false;
        this.communityStatusToast = err?.error?.message || 'Could not add members to community.';
      }
    });
  }

  close(): void {
    this.waService.closeLauncher();
  }
}
