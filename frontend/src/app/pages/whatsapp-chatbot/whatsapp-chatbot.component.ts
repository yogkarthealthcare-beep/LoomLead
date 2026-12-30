import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import {
  WhatsappOutreachService,
  WhatsappCommunity,
  WhatsappChatbotTemplate,
  ChatbotMenuOption
} from '../../services/whatsapp-outreach.service';
import { AuthService } from '../../services/auth.service';
import {
  HoldConfirmButtonComponent,
  MagneticDirective,
  PaginatePipe,
  SkeletonLoaderComponent,
  TabGlideDirective,
  TablePaginationComponent
} from '../../shared/motion';

@Component({
  selector: 'app-whatsapp-chatbot',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    HoldConfirmButtonComponent,
    MagneticDirective,
    PaginatePipe,
    SkeletonLoaderComponent,
    TabGlideDirective,
    TablePaginationComponent
  ],
  templateUrl: './whatsapp-chatbot.component.html'
})
export class WhatsappChatbotComponent implements OnInit {
  activeTab: 'communities' | 'builder' | 'logs' = 'communities';
  toastMessage: string = '';

  // Communities Tab
  communities: WhatsappCommunity[] = [];
  selectedCommunity: WhatsappCommunity | null = null;
  communityMembers: any[] = [];
  newCommunity = {
    name: '',
    category_tag: 'Pharma & Medical',
    description: ''
  };
  isLoadingMembers: boolean = false;

  // Chatbot & Website Architect Builder Tab
  templates: WhatsappChatbotTemplate[] = [];
  activeTemplate: WhatsappChatbotTemplate | null = null;
  editForm: WhatsappChatbotTemplate = {
    name: '',
    category_match: '',
    target_website_mode: 'any',
    website_flow_blueprint: '',
    message_template: '',
    chatbot_menu_json: []
  };

  // Live AI Chatbot Simulator
  simSampleMode: 'no_website' | 'has_website' = 'has_website';
  simSampleContact = {
    business_name: 'MedPlus Pharma & Care',
    category: 'Pharma / Medical',
    city: 'Kanpur',
    phone: '+91 98765 43210',
    website: 'https://medpluskanpur.in'
  };
  simulatorChat: { from: 'bot' | 'user'; text: string }[] = [];
  simulatorInput: string = '';
  simAgreedDetected: boolean = false;
  simSuggestedProjectType: string = 'Website Maintenance & AMC';
  simSuggestedBudget: number = 6999;
  isSimThinking: boolean = false;
  isAiBuildingTemplate: boolean = false;
  aiTemplatePrompt: string = '';

  // Outreach Logs Tab
  logs: any[] = [];
  membersPage: number = 1;
  logsPage: number = 1;

  constructor(
    public waService: WhatsappOutreachService,
    public authService: AuthService
  ) {}

  ngOnInit(): void {
    this.loadAll();
  }

  loadAll(): void {
    this.waService.getCommunities().subscribe(comms => {
      this.communities = comms;
      if (comms.length > 0 && !this.selectedCommunity) {
        this.selectCommunity(comms[0]);
      }
    });

    this.waService.getTemplates().subscribe(tpls => {
      this.templates = tpls;
      if (tpls.length > 0 && !this.activeTemplate) {
        this.selectTemplate(tpls[0]);
      }
    });

    this.waService.getLogs(50).subscribe(logs => {
      this.logs = logs;
    });
  }

  // =========================================================================
  // COMMUNITIES MANAGEMENT
  // =========================================================================

  createCommunity(): void {
    if (this.authService.isDemo()) {
      this.authService.triggerDemoLock('Create WhatsApp Community');
      return;
    }
    if (!this.newCommunity.name.trim()) return;

    this.waService.createCommunity(this.newCommunity).subscribe({
      next: (created) => {
        this.communities.unshift(created);
        this.newCommunity = { name: '', category_tag: 'Pharma & Medical', description: '' };
        this.selectCommunity(created);
        this.showToast(`✅ Community "${created.name}" created!`);
      },
      error: (err) => this.showToast(err?.error?.message || 'Error creating community')
    });
  }

  selectCommunity(comm: WhatsappCommunity): void {
    this.selectedCommunity = comm;
    this.membersPage = 1;
    this.isLoadingMembers = true;
    this.waService.getCommunityMembers(comm.id).subscribe(res => {
      this.isLoadingMembers = false;
      this.communityMembers = res?.members || [];
    });
  }

  deleteCommunity(comm: WhatsappCommunity, event?: Event): void {
    if (event) event.stopPropagation();
    if (this.authService.isDemo()) {
      this.authService.triggerDemoLock('Delete Community');
      return;
    }

    this.waService.deleteCommunity(comm.id).subscribe(ok => {
      if (ok) {
        this.communities = this.communities.filter(c => c.id !== comm.id);
        if (this.selectedCommunity?.id === comm.id) {
          this.selectedCommunity = this.communities[0] || null;
          if (this.selectedCommunity) this.selectCommunity(this.selectedCommunity);
          else this.communityMembers = [];
        }
        this.showToast(`Community "${comm.name}" deleted.`);
      }
    });
  }

  removeMember(memberId: string): void {
    if (!this.selectedCommunity) return;
    if (this.authService.isDemo()) {
      this.authService.triggerDemoLock('Remove Community Member');
      return;
    }
    this.waService.removeCommunityMember(this.selectedCommunity.id, memberId).subscribe(ok => {
      if (ok) {
        this.communityMembers = this.communityMembers.filter(m => m.id !== memberId);
        if (this.selectedCommunity) {
          this.selectedCommunity.member_count = Math.max(0, (this.selectedCommunity.member_count || 1) - 1);
        }
      }
    });
  }

  launchCommunityCampaign(): void {
    if (!this.selectedCommunity || this.communityMembers.length === 0) return;

    const contacts = this.communityMembers.map(m => ({
      lead_id: m.lead_id || null,
      business_name: m.business_name,
      phone: m.phone,
      category: m.category || this.selectedCommunity?.category_tag || 'Business',
      city: m.city || '',
      website: m.website || ''
    }));

    this.waService.openLauncher(contacts, {
      communityId: this.selectedCommunity.id,
      communityName: this.selectedCommunity.name,
      initialTab: 'sender'
    });
  }

  // =========================================================================
  // CHATBOT BUILDER & LIVE SIMULATOR
  // =========================================================================

  selectTemplate(tpl: WhatsappChatbotTemplate): void {
    this.activeTemplate = tpl;
    this.editForm = {
      id: tpl.id,
      name: tpl.name,
      category_match: tpl.category_match,
      target_website_mode: tpl.target_website_mode || 'any',
      website_flow_blueprint: tpl.website_flow_blueprint,
      message_template: tpl.message_template,
      chatbot_menu_json: JSON.parse(JSON.stringify(tpl.chatbot_menu_json || []))
    };
    if (tpl.target_website_mode === 'no_website') {
      this.setSimSampleMode('no_website');
    } else if (tpl.target_website_mode === 'has_website') {
      this.setSimSampleMode('has_website');
    } else {
      this.resetSimulator();
    }
  }

  setSimSampleMode(mode: 'no_website' | 'has_website'): void {
    this.simSampleMode = mode;
    this.simSampleContact.website = mode === 'has_website' ? 'https://medpluskanpur.in' : '';
    this.resetSimulator();
  }

  createNewBlankTemplate(): void {
    this.activeTemplate = null;
    this.editForm = {
      name: 'New Custom Industry Pitch',
      category_match: 'Pharma / Medical',
      target_website_mode: this.simSampleMode,
      website_flow_blueprint:
        '1. Brand Hero & Direct Trust Banner\n2. Services / Products Showcase\n3. Instant WhatsApp Order / Booking\n4. Google Maps & Verified Reviews',
      message_template:
        'Namaste {{business_name}}! 🙏\n\n{{city}} mein aapke {{category}} business ke liye humne ek Website Flow & Architecture ready kiya hai ({{website_status}}):\n\n{{website_flow}}\n\n🤖 Reply karein:\n{{chatbot_menu}}',
      chatbot_menu_json: [
        { key: '1', label: 'See Live Website Demo', reply: 'Aapka custom website demo link aur flow blueprint bhej rahe hain!' },
        { key: '2', label: 'Pricing & Delivery Time', reply: 'Website 5 din mein live ho jati hai, starting ₹6,999.' }
      ]
    };
    this.resetSimulator();
  }

  aiGenerateEditForm(): void {
    this.isAiBuildingTemplate = true;
    this.waService.aiCustomizePitch(this.simSampleContact, this.aiTemplatePrompt).subscribe({
      next: (res) => {
        this.isAiBuildingTemplate = false;
        if (res?.website_flow_blueprint) this.editForm.website_flow_blueprint = res.website_flow_blueprint;
        if (res?.message_template) this.editForm.message_template = res.message_template;
        if (Array.isArray(res?.chatbot_menu_json)) this.editForm.chatbot_menu_json = res.chatbot_menu_json;
        this.resetSimulator();
        this.showToast(`✨ AI Chatbot template customized for ${this.simSampleMode === 'has_website' ? 'Existing Website AMC/Domain' : 'New Website Build'}!`);
      },
      error: () => {
        this.isAiBuildingTemplate = false;
      }
    });
  }

  saveTemplate(): void {
    if (this.authService.isDemo()) {
      this.authService.triggerDemoLock('Save Chatbot Blueprint');
      return;
    }
    if (!this.editForm.name || !this.editForm.message_template) return;

    if (this.editForm.id) {
      this.waService.updateTemplate(this.editForm.id, this.editForm).subscribe(updated => {
        const idx = this.templates.findIndex(t => t.id === updated.id);
        if (idx >= 0) this.templates[idx] = updated;
        this.activeTemplate = updated;
        this.showToast(`💾 Updated "${updated.name}"!`);
      });
    } else {
      this.waService.createTemplate(this.editForm).subscribe(created => {
        this.templates.push(created);
        this.selectTemplate(created);
        this.showToast(`✅ Created new chatbot template "${created.name}"!`);
      });
    }
  }

  addMenuOption(): void {
    const nextKey = String((this.editForm.chatbot_menu_json?.length || 0) + 1);
    this.editForm.chatbot_menu_json.push({
      key: nextKey,
      label: 'New Quick Reply Option',
      reply: 'Thank you! Here are the requested details for {{business_name}}.'
    });
    this.resetSimulator();
  }

  removeMenuOption(idx: number): void {
    this.editForm.chatbot_menu_json.splice(idx, 1);
    this.resetSimulator();
  }

  resetSimulator(): void {
    this.simAgreedDetected = false;
    const initialMsg = this.waService.renderMessagePreview(
      this.simSampleContact,
      this.editForm.message_template,
      this.editForm.website_flow_blueprint,
      this.editForm.chatbot_menu_json
    );
    this.simulatorChat = [{ from: 'bot', text: initialMsg }];
  }

  simulateUserReply(text?: string): void {
    const input = (text || this.simulatorInput || '').trim();
    if (!input) return;

    this.simulatorChat.push({ from: 'user', text: input });
    this.simulatorInput = '';
    this.isSimThinking = true;

    this.waService.aiChatReply(this.simSampleContact, input, this.editForm.chatbot_menu_json).subscribe({
      next: (res) => {
        this.isSimThinking = false;
        this.simulatorChat.push({ from: 'bot', text: res?.reply || 'Thank you for your reply!' });
        if (res?.agreed) {
          this.simAgreedDetected = true;
          this.simSuggestedProjectType = res.suggested_project_type || this.simSuggestedProjectType;
          this.simSuggestedBudget = res.suggested_budget || this.simSuggestedBudget;
        }
      },
      error: () => {
        this.isSimThinking = false;
        this.simulatorChat.push({
          from: 'bot',
          text: 'Dhanyawad! Hamari team aapke query par turant connect karegi.'
        });
      }
    });
  }

  convertSimulatorLeadToProject(): void {
    if (this.authService.isDemo()) {
      this.authService.triggerDemoLock('Convert Agreed Customer to Project');
      return;
    }
    this.waService.convertToProject({
      business_name: this.simSampleContact.business_name,
      phone: this.simSampleContact.phone,
      category: this.simSampleContact.category,
      city: this.simSampleContact.city,
      website: this.simSampleContact.website,
      project_type: this.simSuggestedProjectType,
      stage: 'Qualified',
      budget_value: this.simSuggestedBudget,
      requirements_notes: 'Converted from WhatsApp AI Chatbot discussion'
    }).subscribe({
      next: (res) => {
        this.showToast(`🎉 ${res.message}`);
        this.loadAll();
      },
      error: (err) => this.showToast(err?.error?.message || 'Error converting project')
    });
  }

  convertLogToProject(log: any): void {
    if (this.authService.isDemo()) {
      this.authService.triggerDemoLock('Convert Customer to Project');
      return;
    }
    const projectType = prompt(
      'Enter Project Type (e.g. Website Maintenance & AMC, Domain & Server Fix, New Website Development):',
      'Website Maintenance & AMC'
    );
    if (!projectType) return;

    this.waService.convertToProject({
      log_id: log.id,
      lead_id: log.lead_id || null,
      community_id: log.community_id || null,
      business_name: log.business_name || 'Business',
      phone: log.phone,
      category: log.category || 'Business',
      project_type: projectType,
      stage: 'Qualified',
      budget_value: 6999,
      requirements_notes: `Converted from WhatsApp outreach (${log.launch_method})`
    }).subscribe({
      next: (res) => {
        this.showToast(`🎉 ${res.message}`);
        this.loadAll();
      },
      error: (err) => this.showToast(err?.error?.message || 'Failed to convert log to project')
    });
  }

  showToast(msg: string): void {
    this.toastMessage = msg;
    setTimeout(() => (this.toastMessage = ''), 4500);
  }
}
