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

@Component({
  selector: 'app-whatsapp-chatbot',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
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
    website_flow_blueprint: '',
    message_template: '',
    chatbot_menu_json: []
  };

  // Live Chatbot Simulator
  simSampleContact = {
    business_name: 'MedPlus Pharma & Care',
    category: 'Pharma / Medical',
    city: 'Kanpur',
    phone: '+91 98765 43210',
    website: ''
  };
  simulatorChat: { from: 'bot' | 'user'; text: string }[] = [];
  simulatorInput: string = '';

  // Outreach Logs Tab
  logs: any[] = [];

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
    this.isLoadingMembers = true;
    this.waService.getCommunityMembers(comm.id).subscribe(res => {
      this.isLoadingMembers = false;
      this.communityMembers = res?.members || [];
    });
  }

  deleteCommunity(comm: WhatsappCommunity, event: Event): void {
    event.stopPropagation();
    if (this.authService.isDemo()) {
      this.authService.triggerDemoLock('Delete Community');
      return;
    }
    if (!confirm(`Delete community "${comm.name}" and its member list?`)) return;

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
      website_flow_blueprint: tpl.website_flow_blueprint,
      message_template: tpl.message_template,
      chatbot_menu_json: JSON.parse(JSON.stringify(tpl.chatbot_menu_json || []))
    };
    this.resetSimulator();
  }

  createNewBlankTemplate(): void {
    this.activeTemplate = null;
    this.editForm = {
      name: 'New Custom Industry Pitch',
      category_match: 'Pharma / Medical',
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

    const match = (this.editForm.chatbot_menu_json || []).find(
      (opt: ChatbotMenuOption) =>
        opt.key.toLowerCase() === input.toLowerCase() ||
        opt.label.toLowerCase().includes(input.toLowerCase())
    );

    setTimeout(() => {
      if (match) {
        const replyRendered = match.reply
          .replace(/\{\{business_name\}\}/gi, this.simSampleContact.business_name)
          .replace(/\{\{category\}\}/gi, this.simSampleContact.category)
          .replace(/\{\{city\}\}/gi, this.simSampleContact.city)
          .replace(/\{\{phone\}\}/gi, this.simSampleContact.phone);
        this.simulatorChat.push({ from: 'bot', text: replyRendered });
      } else {
        this.simulatorChat.push({
          from: 'bot',
          text: 'Dhanyawad! Kripya menu mein se number reply karein (e.g. 1, 2, 3) ya hamari team aapse call par connect karegi.'
        });
      }
    }, 250);
  }

  showToast(msg: string): void {
    this.toastMessage = msg;
    setTimeout(() => (this.toastMessage = ''), 4500);
  }
}
