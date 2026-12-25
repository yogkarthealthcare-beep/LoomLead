import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class ExtensionGuideService {
  readonly staticDownloadUrl = '/downloads/loomlead-wa-extension.zip';
  readonly apiDownloadUrl = 'https://api.yogkart.com/loomlead/api/v1/extension/download';

  private modalOpenSubject = new BehaviorSubject<boolean>(false);
  public modalOpen$ = this.modalOpenSubject.asObservable();

  openGuideAndDownload(triggerDownload: boolean = true): void {
    if (triggerDownload) {
      const a = document.createElement('a');
      a.href = this.staticDownloadUrl;
      a.download = 'loomlead-wa-extension.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
    this.modalOpenSubject.next(true);
  }

  close(): void {
    this.modalOpenSubject.next(false);
  }
}
