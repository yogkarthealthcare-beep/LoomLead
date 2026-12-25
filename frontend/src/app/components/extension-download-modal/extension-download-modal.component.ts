import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { ExtensionGuideService } from '../../services/extension-guide.service';

@Component({
  selector: 'app-extension-download-modal',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './extension-download-modal.component.html'
})
export class ExtensionDownloadModalComponent implements OnInit, OnDestroy {
  isOpen: boolean = false;
  copiedUrl: boolean = false;
  private sub?: Subscription;

  constructor(public extService: ExtensionGuideService) {}

  ngOnInit(): void {
    this.sub = this.extService.modalOpen$.subscribe(open => {
      this.isOpen = open;
      this.copiedUrl = false;
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  copyExtensionsUrl(): void {
    navigator.clipboard?.writeText('chrome://extensions/');
    this.copiedUrl = true;
    setTimeout(() => (this.copiedUrl = false), 2500);
  }

  close(): void {
    this.extService.close();
  }
}
