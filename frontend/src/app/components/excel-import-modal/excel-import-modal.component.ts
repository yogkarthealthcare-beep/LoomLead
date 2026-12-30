import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import {
  ExcelImportService,
  ExcelColumnMapping,
  ExcelPreviewRow
} from '../../services/excel-import.service';
import { AuthService } from '../../services/auth.service';
import { PaginatePipe, TablePaginationComponent } from '../../shared/motion';

@Component({
  selector: 'app-excel-import-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, PaginatePipe, TablePaginationComponent],
  templateUrl: './excel-import-modal.component.html'
})
export class ExcelImportModalComponent implements OnInit, OnDestroy {
  isOpen: boolean = false;
  step: 'upload' | 'preview' = 'upload';

  selectedFile: File | null = null;
  fileName: string = '';
  headers: string[] = [];
  rawRows: any[] = [];
  mapping: ExcelColumnMapping = { nameCol: '', phoneCol: '', emailCol: '' };

  total: number = 0;
  validNew: number = 0;
  duplicates: number = 0;
  invalid: number = 0;
  previewRows: ExcelPreviewRow[] = [];

  statusFilter: 'all' | 'new' | 'duplicate' | 'invalid' = 'all';
  previewPage: number = 1;
  previewPageSize: number = 10;
  isParsing: boolean = false;
  isConfirming: boolean = false;
  errorMessage: string = '';

  private sub?: Subscription;

  constructor(
    private excelService: ExcelImportService,
    private authService: AuthService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.sub = this.excelService.modalOpen$.subscribe(open => {
      this.isOpen = open;
      if (open) {
        this.resetState();
      }
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  resetState(): void {
    this.step = 'upload';
    this.selectedFile = null;
    this.fileName = '';
    this.headers = [];
    this.rawRows = [];
    this.mapping = { nameCol: '', phoneCol: '', emailCol: '' };
    this.total = 0;
    this.validNew = 0;
    this.duplicates = 0;
    this.invalid = 0;
    this.previewRows = [];
    this.statusFilter = 'all';
    this.previewPage = 1;
    this.isParsing = false;
    this.isConfirming = false;
    this.errorMessage = '';
  }

  close(): void {
    this.excelService.closeModal();
  }

  onFileSelected(event: any): void {
    const file: File | undefined = event?.target?.files?.[0];
    if (!file) return;
    this.uploadAndPreview(file);
  }

  uploadAndPreview(file: File): void {
    if (this.authService.isDemo()) {
      this.authService.triggerDemoLock('Excel / CSV Lead Import');
      return;
    }

    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.xlsx') && !lower.endsWith('.csv')) {
      this.errorMessage = 'Please select a valid .xlsx or .csv file.';
      return;
    }

    this.selectedFile = file;
    this.isParsing = true;
    this.errorMessage = '';

    this.excelService.previewFile(file).subscribe({
      next: (res) => {
        this.isParsing = false;
        this.fileName = res.fileName;
        this.headers = res.headers || [];
        this.rawRows = res.rawRows || [];
        this.mapping = res.mapping || { nameCol: '', phoneCol: '', emailCol: '' };
        this.total = res.total || 0;
        this.validNew = res.validNew || 0;
        this.duplicates = res.duplicates || 0;
        this.invalid = res.invalid || 0;
        this.previewRows = res.previewRows || [];
        this.step = 'preview';
      },
      error: (err) => {
        this.isParsing = false;
        this.errorMessage = err?.error?.message || 'Could not parse the uploaded file.';
      }
    });
  }

  onMappingChanged(): void {
    if (!this.rawRows.length) return;
    this.isParsing = true;
    this.excelService.recheckPreview({
      fileName: this.fileName,
      rawRows: this.rawRows,
      mapping: this.mapping,
      previewRows: null
    }).subscribe({
      next: (res) => {
        this.isParsing = false;
        this.total = res.total;
        this.validNew = res.validNew;
        this.duplicates = res.duplicates;
        this.invalid = res.invalid;
        this.previewRows = res.previewRows;
      },
      error: () => (this.isParsing = false)
    });
  }

  revalidateInlineEdits(): void {
    this.isParsing = true;
    this.excelService.recheckPreview({
      fileName: this.fileName,
      rawRows: [],
      mapping: this.mapping,
      previewRows: this.previewRows
    }).subscribe({
      next: (res) => {
        this.isParsing = false;
        this.total = res.total;
        this.validNew = res.validNew;
        this.duplicates = res.duplicates;
        this.invalid = res.invalid;
        this.previewRows = res.previewRows;
      },
      error: () => (this.isParsing = false)
    });
  }

  get filteredPreviewRows(): ExcelPreviewRow[] {
    if (this.statusFilter === 'all') return this.previewRows;
    return this.previewRows.filter(r => r.status === this.statusFilter);
  }

  get approvedNewCount(): number {
    return this.previewRows.filter(r => r.status === 'new' && r.selected).length;
  }

  toggleRowSelection(row: ExcelPreviewRow): void {
    if (row.status !== 'new') return;
    row.selected = !row.selected;
  }

  downloadSampleCsv(): void {
    const sample = [
      'Name,Contact Number,Email,Company,City,Category',
      'Rahul Sharma,9876543210,rahul@sharmapharma.in,Sharma Pharma,Kanpur,Pharma / Medical',
      'Priya Verma,+91 98111 22334,priya@apexclinic.com,Apex Dental Clinic,Delhi,Dental Clinic',
      'Invalid Row Only Name,,,Demo Corp,Mumbai,Business'
    ].join('\r\n');

    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'loomlead_sample_import.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  }

  confirmAndSave(): void {
    if (this.authService.isDemo()) {
      this.authService.triggerDemoLock('Confirm Excel Lead Import');
      return;
    }

    if (this.approvedNewCount === 0) {
      this.errorMessage = 'No approved New leads selected to save.';
      return;
    }

    this.isConfirming = true;
    this.errorMessage = '';

    this.excelService.confirmImport({
      fileName: this.fileName,
      rows: this.previewRows,
      totalRows: this.total
    }).subscribe({
      next: (res) => {
        this.isConfirming = false;
        this.excelService.notifyImportCompleted(res);
        this.close();
        if (!this.router.url.includes('/leads')) {
          this.router.navigate(['/leads-history']);
        }
      },
      error: (err) => {
        this.isConfirming = false;
        this.errorMessage = err?.error?.message || 'Failed to save Excel leads.';
      }
    });
  }
}
