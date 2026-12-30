import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { distributeCards, DistributionResult } from './calculator/distribution';
import {
  calculateAdvancedPurchase,
  AdvancedCalculationResult,
  SetCalculationInput,
} from './calculator/purchase';
import {
  formatCents,
  MoneyInputError,
  parseCardCount,
  parseOptionalCents,
  parseCents,
} from './calculator/money';
import { isTheme, THEME_OPTIONS, ThemeService } from './theme.service';

type CalculatorMode = 'standard' | 'advanced';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
})
export class AppComponent {
  private readonly formBuilder = inject(FormBuilder);
  protected readonly themeService = inject(ThemeService);
  protected readonly themeOptions = THEME_OPTIONS;

  protected mode: CalculatorMode = 'standard';
  protected standardResult: DistributionResult | null = null;
  protected advancedResult: AdvancedCalculationResult | null = null;
  protected standardError = '';
  protected advancedError = '';
  protected copyMessage = '';

  protected readonly standardForm = this.formBuilder.nonNullable.group({
    total: ['', Validators.required],
    cards: ['', Validators.required],
    maxSpread: ['3'],
  });

  protected readonly advancedForm = this.formBuilder.nonNullable.group({
    sets: this.formBuilder.array([this.createSet()]),
    tax: [''],
    shipping: [''],
    paid: [''],
    maxSpread: ['3'],
  });

  protected get sets(): FormArray {
    return this.advancedForm.controls.sets;
  }

  protected selectMode(mode: CalculatorMode): void {
    this.mode = mode;
    this.copyMessage = '';
  }

  protected setTheme(theme: string): void {
    if (isTheme(theme)) {
      this.themeService.setTheme(theme);
    }
  }

  protected addSet(): void {
    this.sets.push(this.createSet());
    this.advancedResult = null;
    this.advancedError = '';
  }

  protected removeSet(index: number): void {
    if (this.sets.length === 1) {
      return;
    }
    this.sets.removeAt(index);
    this.advancedResult = null;
    this.advancedError = '';
  }

  protected calculateStandard(): void {
    this.standardError = '';
    this.standardResult = null;
    this.copyMessage = '';
    try {
      const totalCents = parseCents(this.standardForm.controls.total.value, 'Total price');
      const cardCount = parseCardCount(this.standardForm.controls.cards.value);
      const result = distributeCards(totalCents, cardCount);
      this.assertSpread(result.spreadCents, this.standardForm.controls.maxSpread.value);
      this.standardResult = result;
    } catch (error: unknown) {
      this.standardError = this.errorMessage(error);
    }
  }

  protected calculateAdvanced(): void {
    this.advancedError = '';
    this.advancedResult = null;
    try {
      const inputs: SetCalculationInput[] = this.sets.controls.map((control, index) => {
        const value = control.getRawValue();
        return {
          name: value.name,
          cardCount: parseCardCount(value.cards, `Set ${index + 1} card count`),
          subtotalCents: parseCents(value.subtotal, `Set ${index + 1} pre-tax price`),
        };
      });
      const taxCents = parseOptionalCents(this.advancedForm.controls.tax.value, 'Sales tax');
      const shippingCents = parseOptionalCents(
        this.advancedForm.controls.shipping.value,
        'Shipping or other charges',
      );
      const paidValue = this.advancedForm.controls.paid.value;
      const paidCents = paidValue.trim()
        ? parseCents(paidValue, 'Overall amount paid')
        : undefined;
      const result = calculateAdvancedPurchase({
        sets: inputs,
        taxCents,
        shippingCents,
        paidCents,
      });
      const maxSpread = this.advancedForm.controls.maxSpread.value;
      result.sets.forEach((set) => this.assertSpread(set.distribution.spreadCents, maxSpread));
      this.advancedResult = result;
    } catch (error: unknown) {
      this.advancedError = this.errorMessage(error);
    }
  }

  protected async copyStandardDistribution(): Promise<void> {
    if (!this.standardResult) {
      return;
    }
    const lines = this.standardResult.tiers.map(
      (tier) => `${tier.quantity.toString()} cards × ${formatCents(tier.priceCents)}`,
    );
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      this.copyMessage = 'Distribution copied.';
    } catch {
      this.copyMessage = 'Clipboard access was unavailable. Select the result text to copy it.';
    }
  }

  protected money(cents: bigint): string {
    return formatCents(cents);
  }

  protected quantity(quantity: bigint): string {
    return quantity.toString();
  }

  protected exactDifference(cents: bigint): string {
    return cents === 0n ? 'Yes' : `No (${formatCents(cents)} difference)`;
  }

  protected isExact(cents: bigint): boolean {
    return cents === 0n;
  }

  protected hasCharge(cents: bigint): boolean {
    return cents > 0n;
  }

  protected trackSet(index: number): number {
    return index;
  }

  private createSet() {
    return this.formBuilder.nonNullable.group({
      name: [''],
      cards: ['', Validators.required],
      subtotal: ['', Validators.required],
    });
  }

  private assertSpread(spreadCents: bigint, maximum: string): void {
    const maximumCents = BigInt(maximum);
    if (spreadCents > maximumCents) {
      throw new MoneyInputError(
        `The exact distribution differs by ${formatCents(spreadCents)}, which exceeds the selected ${formatCents(maximumCents)} limit.`,
      );
    }
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Unable to calculate this purchase.';
  }
}
