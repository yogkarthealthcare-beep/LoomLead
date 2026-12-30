import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../services/auth.service';
import { PaginatePipe, TablePaginationComponent } from '../../shared/motion';

@Component({
  selector: 'app-pricing',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, PaginatePipe, TablePaginationComponent],
  templateUrl: './pricing.component.html'
})
export class PricingComponent implements OnInit {
  private apiUrl = 'https://api.yogkart.com/loomlead/api/v1/billing';

  isYearly: boolean = true; // Default highlight: Annual ₹99/mo x 12 = ₹1,188 (~₹1,200) + 18% GST
  selectedPlanForUpgrade: any = null;
  showCheckoutModal: boolean = false;
  isProcessingOrder: boolean = false;
  checkoutError: string = '';
  completedOrder: any = null;
  billingOrders: any[] = [];
  ordersPage: number = 1;
  couponCode: string = '';

  readonly gstRate = 18;

  plans = [
    {
      code: 'free',
      name: 'Free Starter',
      tagline: 'Register free & test LoomLead workspace with starter quotas',
      monthlyPrice: 0,
      yearlyPrice: 0,
      users: 'Up to 2 Users',
      leads: '500 Leads',
      gmaps: '50 Searches / mo',
      badge: 'Free Signup',
      color: 'secondary',
      popular: false,
      features: [
        { name: 'Google Auth & Email Signup', included: true },
        { name: 'Google Maps B2B Lead Finder', included: true },
        { name: 'Excel / CSV Import with Preview', included: true },
        { name: 'Zero-API WhatsApp AI Chatbot', included: true },
        { name: 'Sales Pipeline & Lead Scoring', included: true },
        { name: 'Phone Contacts (.vcf) Download', included: true }
      ]
    },
    {
      code: 'pro_99',
      name: 'LoomLead All-Access Pro',
      tagline: 'Only ₹99/month! Full platform access — pay monthly or ₹1,188/year (~₹1,200) + 18% GST',
      monthlyPrice: 99,
      yearlyPrice: 1188,
      users: 'Up to 10 Team Users',
      leads: '1,00,000 Leads Storage',
      gmaps: '5,000 Searches / mo',
      badge: 'Best Value • ₹99/mo',
      color: 'primary',
      popular: true,
      features: [
        { name: 'Everything in Free Starter + High Scale Limits', included: true },
        { name: 'Unlimited WhatsApp Chatbot & Communities', included: true },
        { name: 'Unlimited Excel / CSV Imports & Batches', included: true },
        { name: 'Drip Sequences & AI Agent Copilot', included: true },
        { name: 'Rule-Based Lead Scoring (0–100)', included: true },
        { name: 'Public REST API, Webhooks & GST Invoice', included: true }
      ]
    }
  ];

  constructor(
    private http: HttpClient,
    public authService: AuthService
  ) {}

  ngOnInit(): void {
    this.loadOrders();
  }

  loadOrders(): void {
    if (this.authService.isDemo()) return;
    this.http.get<any>(`${this.apiUrl}/orders`).subscribe({
      next: (res) => {
        this.billingOrders = res?.data || [];
      },
      error: () => {}
    });
  }

  getBaseAmount(plan: any): number {
    if (!plan) return 0;
    return this.isYearly ? plan.yearlyPrice : plan.monthlyPrice;
  }

  getGstAmount(plan: any): number {
    return Math.round(this.getBaseAmount(plan) * 0.18 * 100) / 100;
  }

  getTotalPayable(plan: any): number {
    return Math.round((this.getBaseAmount(plan) + this.getGstAmount(plan)) * 100) / 100;
  }

  selectPlan(plan: any): void {
    if (this.authService.isDemo()) {
      this.authService.triggerDemoLock('Plan Subscription & GST Billing');
      return;
    }
    this.selectedPlanForUpgrade = plan;
    this.completedOrder = null;
    this.checkoutError = '';
    this.showCheckoutModal = true;
  }

  confirmSubscription(): void {
    if (!this.selectedPlanForUpgrade) return;
    if (this.authService.isDemo()) {
      this.authService.triggerDemoLock('Plan Purchase');
      return;
    }

    this.isProcessingOrder = true;
    this.checkoutError = '';

    this.http
      .post<any>(`${this.apiUrl}/subscribe`, {
        plan_code: this.selectedPlanForUpgrade.code,
        billing_cycle: this.isYearly ? 'yearly' : 'monthly',
        coupon_code: this.couponCode
      })
      .subscribe({
        next: (res) => {
          this.isProcessingOrder = false;
          this.completedOrder = res.order;
          if (res.subscription) {
            this.authService.updateSessionPlan(
              res.subscription.plan,
              res.subscription.plan_name,
              res.subscription.status
            );
          }
          this.loadOrders();
        },
        error: (err) => {
          this.isProcessingOrder = false;
          this.checkoutError = err?.error?.message || 'Could not activate subscription.';
        }
      });
  }
}
