import { Directive, Input } from '@angular/core';

/**
 * Retained selector stub for backward template compatibility.
 * Motion budget is intentionally focused on Expanding Search, Gliding Tab Pill, and Button-to-Progress.
 */
@Directive({
  selector: '[llMagnetic]',
  standalone: true
})
export class MagneticDirective {
  @Input('llMagnetic') strength: number | '' = 0;
}
