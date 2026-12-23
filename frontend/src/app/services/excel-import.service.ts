import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { map } from 'rxjs/operators';

export interface ExcelColumnMapping {
  nameCol: string;
  phoneCol: string;
  emailCol: string;
  companyCol?: string;
  cityCol?: string;
  categoryCol?: string;
}

export interface ExcelPreviewRow {
  rowIndex: number;
  name: string;
  phone: string;
  normalized_phone: string | null;
  email: string;
  normalized_email: string | null;
  company_name: string;
  city: string;
  category: string;
  status: 'new' | 'duplicate' | 'invalid';
  duplicateSource?: 'db' | 'file' | null;
  reason: string;
  selected: boolean;
}

export interface ExcelPreviewResponse {
  fileName: string;
  headers: string[];
  mapping: ExcelColumnMapping;
  rawRows?: any[];
  total: number;
  validNew: number;
  duplicates: number;
  invalid: number;
  previewRows: ExcelPreviewRow[];
}

export interface ExcelImportCompleteEvent {
  savedNew: number;
  duplicatesSkipped: number;
  invalidSkipped: number;
  batchId: string;
  message: string;
}

@Injectable({
  providedIn: 'root'
})
export class ExcelImportService {
  private apiUrl = 'https://api.yogkart.com/loomlead/api/v1/leads/import';

  private modalOpenSubject = new BehaviorSubject<boolean>(false);
  public modalOpen$ = this.modalOpenSubject.asObservable();

  private importCompletedSubject = new Subject<ExcelImportCompleteEvent>();
  public importCompleted$ = this.importCompletedSubject.asObservable();

  constructor(private http: HttpClient) {}

  openModal(): void {
    this.modalOpenSubject.next(true);
  }

  closeModal(): void {
    this.modalOpenSubject.next(false);
  }

  notifyImportCompleted(event: ExcelImportCompleteEvent): void {
    this.importCompletedSubject.next(event);
  }

  previewFile(file: File, mapping?: ExcelColumnMapping): Observable<ExcelPreviewResponse> {
    const formData = new FormData();
    formData.append('file', file);
    if (mapping) {
      formData.append('mapping', JSON.stringify(mapping));
    }
    return this.http.post<any>(`${this.apiUrl}/preview`, formData).pipe(map(res => res as ExcelPreviewResponse));
  }

  recheckPreview(payload: {
    fileName: string;
    rawRows?: any[];
    mapping?: ExcelColumnMapping;
    previewRows?: ExcelPreviewRow[] | null;
  }): Observable<ExcelPreviewResponse> {
    return this.http.post<any>(`${this.apiUrl}/preview`, payload).pipe(map(res => res as ExcelPreviewResponse));
  }

  confirmImport(payload: {
    fileName: string;
    rows: ExcelPreviewRow[];
    totalRows: number;
  }): Observable<ExcelImportCompleteEvent> {
    return this.http.post<any>(`${this.apiUrl}/confirm`, payload).pipe(map(res => res as ExcelImportCompleteEvent));
  }

  getBatches(): Observable<any[]> {
    return this.http.get<any>(`${this.apiUrl}/batches`).pipe(map(res => res?.data || []));
  }
}
