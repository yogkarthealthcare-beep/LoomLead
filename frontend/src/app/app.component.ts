import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CrmService } from './services/crm.service';
import { AuthService, UserSession } from './services/auth.service';
import { WhatsappChatbotModalComponent } from './components/whatsapp-chatbot-modal/whatsapp-chatbot-modal.component';
import { ExcelImportModalComponent } from './components/excel-import-modal/excel-import-modal.component';
import { ExtensionDownloadModalComponent } from './components/extension-download-modal/extension-download-modal.component';
import {
  SearchExpandComponent,
  MagneticDirective,
  VelocityTiltDirective
} from './shared/motion';

interface ChatMessage {
  sender: 'user' | 'agent';
  text: string;
  timestamp: string;
  suggestions?: string[];
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    FormsModule,
    WhatsappChatbotModalComponent,
    ExcelImportModalComponent,
    ExtensionDownloadModalComponent,
    SearchExpandComponent,
    MagneticDirective,
    VelocityTiltDirective
  ],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent {
  public authService: AuthService = inject(AuthService);
  public router: Router = inject(Router);
  public crmService: CrmService = inject(CrmService);

  public title: string = 'LoomLead CRM';
  public isSidebarOpen: boolean = false;
  public isAiChatOpen: boolean = false;
  public aiPromptInput: string = '';
  public globalSearchText: string = '';
  public globalMatchType: 'broad' | 'exact' = 'broad';
  public globalQuickCity: string = '';
  public recentGlobalSearches: string[] = [];

  public chatMessages: ChatMessage[] = [
    {
      sender: 'agent',
      text: 'Namaste! Main aapka LoomLead AI Assistant hoon. Aap mujhse bol sakte hain: "Hot leads dikhao", "Google Maps scraper open karo", ya "Rahul ko call karne ka task banao".',
      timestamp: 'Just now',
      suggestions: [
        'Hot leads dikhao',
        'Google Maps lead scraper open karo',
        'Rahul ko call karne ka task banao',
        'Aaj ka revenue summary batao'
      ]
    }
  ];

  constructor() {
    this.router.events.subscribe(() => {
      this.closeSidebar();
    });
    try {
      const saved = localStorage.getItem('loomlead_recent_searches');
      if (saved) this.recentGlobalSearches = JSON.parse(saved);
    } catch {}
  }

  /**
   * Checks if current active route is login / register
   */
  public get isLoginPage(): boolean {
    return this.router.url.includes('/login');
  }

  public get isLeadsPage(): boolean {
    return this.router.url.startsWith('/leads');
  }

  public get currentUser(): UserSession | null {
    return this.authService.currentUserValue;
  }

  public get isDemo(): boolean {
    return this.authService.isDemo();
  }

  public get isSuperAdmin(): boolean {
    return this.authService.isSuperAdmin();
  }

  public get demoModal(): { isOpen: boolean; featureName: string } {
    return this.authService.demoModalValue;
  }

  public closeDemoLock(): void {
    this.authService.closeDemoLock();
  }

  /**
   * Toggles the mobile drawer sidebar
   */
  public toggleSidebar(): void {
    this.isSidebarOpen = !this.isSidebarOpen;
  }

  /**
   * Closes the mobile drawer sidebar
   */
  public closeSidebar(): void {
    this.isSidebarOpen = false;
  }

  /**
   * Auto-closes sidebar on mobile when navigating
   */
  public onNavLinkClick(): void {
    if (window.innerWidth < 992) {
      this.closeSidebar();
    }
  }

  public onGlobalSearch(overrideQuery?: string): void {
    const q = (overrideQuery !== undefined ? overrideQuery : this.globalSearchText).trim();
    if (!q) return;
    if (this.authService.isDemo()) {
      this.authService.triggerDemoLock('Global Google Maps Search');
      return;
    }
    this.recentGlobalSearches = [q, ...this.recentGlobalSearches.filter(x => x !== q)].slice(0, 5);
    try {
      localStorage.setItem('loomlead_recent_searches', JSON.stringify(this.recentGlobalSearches));
    } catch {}

    this.router.navigate(['/google-maps-leads'], {
      queryParams: {
        q,
        ...(this.globalQuickCity ? { city: this.globalQuickCity } : {}),
        match: this.globalMatchType
      }
    });
    this.globalSearchText = '';
  }

  public clearRecentGlobalSearches(): void {
    this.recentGlobalSearches = [];
    try {
      localStorage.removeItem('loomlead_recent_searches');
    } catch {}
  }

  public toggleAiChat(): void {
    this.isAiChatOpen = !this.isAiChatOpen;
  }

  public sendAiPrompt(customText?: string): void {
    const textToSend = customText || this.aiPromptInput;
    if (!textToSend || textToSend.trim() === '') return;

    // Push user message
    this.chatMessages.push({
      sender: 'user',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });

    this.aiPromptInput = '';

    // Query AI Copilot Service
    this.crmService.askAICopilot(textToSend).subscribe(res => {
      this.chatMessages.push({
        sender: 'agent',
        text: res.message,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        suggestions: res.suggestions
      });

      // Execute autonomous action if returned
      if (res.action) {
        if (res.action.type === 'NAVIGATE') {
          this.router.navigate([res.action.route]);
        } else if (res.action.type === 'FILTER_LEADS') {
          this.router.navigate(['/leads']);
        }
      }
    });
  }

  public logout(): void {
    this.closeSidebar();
    this.isAiChatOpen = false;
    this.authService.logout();
  }
}
