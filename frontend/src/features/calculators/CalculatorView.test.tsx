import { render, screen, fireEvent } from '@testing-library/react';
import { beforeEach, describe, it, expect, vi } from 'vitest';
import CalculatorView from './CalculatorView';
import { soundFx } from '../gamification/soundFxService';

describe('CalculatorView Component', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });
  it('renders default inputs and displays initial calculation', () => {
    render(<CalculatorView />);

    expect(screen.getByText(/High-Yield Savings & CD Calculator/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Starting Cash/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Monthly Contribution/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/How Long/i)).toBeInTheDocument();
    expect(screen.getByText(/Projected Final Balance/i)).toBeInTheDocument();
    // Textbook intro banner & duplicate top Tuck removed
    expect(screen.queryByText(/What is the Compound Interest Calculator\?/i)).not.toBeInTheDocument();
    expect(screen.getAllByText(/Coach Tuck/i)).toHaveLength(1);
  });

  it('updates calculation when inputs change', () => {
    render(<CalculatorView />);

    const startInput = screen.getByLabelText(/Starting Cash/i);
    const monthlyInput = screen.getByLabelText(/Monthly Contribution/i);
    const rateInput = screen.getByLabelText(/Annual Interest Rate/i);
    const horizonInput = screen.getByLabelText(/How Long/i);

    // Apply Reference Check 1: 1000 start, 100/mo, 0% rate, 12 months
    fireEvent.change(startInput, { target: { value: '1000' } });
    fireEvent.change(monthlyInput, { target: { value: '100' } });
    fireEvent.change(rateInput, { target: { value: '0' } });
    fireEvent.change(horizonInput, { target: { value: '12' } });

    expect(screen.getByText('$2,200.00')).toBeInTheDocument();
    expect(screen.getByText('$1,200.00')).toBeInTheDocument();
    expect(screen.getByText('$0.00')).toBeInTheDocument();
  });

  it('applies quick preset scenarios and plays coin ping on Goal Preset cards', () => {
    const coinSpy = vi.spyOn(soundFx, 'playCoinPing').mockImplementation(() => {});
    render(<CalculatorView />);

    const bobaCard = screen.getByRole('button', { name: /Boba Stash/i });
    fireEvent.click(bobaCard);
    expect(coinSpy).toHaveBeenCalled();

    coinSpy.mockClear();
    const carCard = screen.getByRole('button', { name: /First Car/i });
    fireEvent.click(carCard);
    expect(coinSpy).toHaveBeenCalledTimes(1);

    const refCheckBtn = screen.getByText(/High-Growth ETF Check \(12%\)/i);
    fireEvent.click(refCheckBtn);

    // Should switch to investment mode and display $1,120.00
    expect(screen.getByText('$1,120.00')).toBeInTheDocument();
    expect(screen.getByText('$120.00')).toBeInTheDocument();
  });

  it('displays validation error and clears results when negative rate entered in savings mode', () => {
    render(<CalculatorView />);

    const rateInput = screen.getByLabelText(/Annual Interest Rate/i);
    fireEvent.change(rateInput, { target: { value: '-5' } });

    expect(screen.getByText(/Savings interest rate assumptions must be nonnegative/i)).toBeInTheDocument();
    expect(screen.getByText(/Please correct the input errors/i)).toBeInTheDocument();
  });

  it('allows negative rates in investment mode and reflects negative-return math in Goal Solver', () => {
    render(<CalculatorView />);

    const investmentTab = screen.getByRole('tab', { name: /Investment Growth/i });
    fireEvent.click(investmentTab);

    const rateInput = screen.getByLabelText(/Projected Annual Return/i);
    fireEvent.change(rateInput, { target: { value: '-10' } });

    const startInput = screen.getByLabelText(/Starting Cash/i);
    fireEvent.change(startInput, { target: { value: '1000' } });

    const monthlyInput = screen.getByLabelText(/Monthly Contribution/i);
    fireEvent.change(monthlyInput, { target: { value: '0' } });

    const horizonInput = screen.getByLabelText(/How Long/i);
    fireEvent.change(horizonInput, { target: { value: '12' } });

    expect(screen.getByText('$900.00')).toBeInTheDocument();
    expect(screen.getByText('-$100.00')).toBeInTheDocument();

    // Check Goal Solver under negative return (0/mo at -10% is unreachable)
    fireEvent.click(screen.getByRole('tab', { name: /Hit My Goal/i }));
    expect(screen.getByText(/monthly losses equal or exceed your deposits/i)).toBeInTheDocument();

    // With $200/mo toward $2,500 goal at -10%, takes longer than 0% cash
    fireEvent.change(monthlyInput, { target: { value: '200' } });
    fireEvent.click(screen.getByRole('button', { name: /Target goal \$2\.5k/i }));
    expect(screen.getByText(/longer due to negative returns/i)).toBeInTheDocument();
  });

  it('asks for a missing input and rejects a fractional month without showing a projection', () => {
    render(<CalculatorView />);
    const input = screen.getByLabelText(/How Long/i);
    fireEvent.change(input, { target: { value: '12.5' } });
    expect(screen.getByText('Horizon must be whole months.')).toBeInTheDocument();
    expect(screen.queryByText('Projected Final Balance')).not.toBeInTheDocument();
    fireEvent.change(input, { target: { value: '' } });
    expect(screen.getByText('Horizon must be a valid finite number.')).toBeInTheDocument();
  });

  it('switches cleanly between the 3 secondary tabs with only 1 panel expanded at a time', () => {
    render(<CalculatorView />);

    // Default tab: Compare Banks
    expect(screen.getByText(/Where to Put Your Money/i)).toBeInTheDocument();
    expect(screen.queryByText(/Month-by-Month Breakdown/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/When Do I Hit My Goal\?/i)).not.toBeInTheDocument();

    // Switch to Math & Table
    fireEvent.click(screen.getByRole('tab', { name: /Math & Table/i }));
    expect(screen.getByText(/Month-by-Month Breakdown/i)).toBeInTheDocument();
    expect(screen.queryByText(/Where to Put Your Money/i)).not.toBeInTheDocument();

    // Switch back to Compare Banks
    fireEvent.click(screen.getByRole('tab', { name: /Compare Banks/i }));
    expect(screen.queryByText(/Month-by-Month Breakdown/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Where to Put Your Money/i)).toBeInTheDocument();
  });

  it('collapses mandatory financial disclosures into a 1-line details summary', () => {
    render(<CalculatorView />);

    expect(
      screen.getByText(/Educational estimates only · View formulas & assumptions/i)
    ).toBeInTheDocument();
    expect(screen.getAllByText(/Effective Annual Rate/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Exclusions/i)).toBeInTheDocument();
    expect(screen.getAllByText(/No Guarantee/i).length).toBeGreaterThanOrEqual(1);
  });

  it('renders 3-way HYSA fact-check, compounding milestones, goal solver, and inflation toggle across tabs', () => {
    render(<CalculatorView />);

    // 1. Compare Banks tab (default)
    expect(screen.getByText(/Where to Put Your Money/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Big Bank/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/High-Yield/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/S&P 500 ETF/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Money Left on the Table/i)).toBeInTheDocument();
    expect(screen.getByText(/Variable rate · FDIC-insured principal/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Variable APY \(HYSA\) or Fixed APY \(CD\) — FDIC insures deposits up to \$250,000/i)
    ).toBeInTheDocument();
    expect(screen.queryByText(/Safe, guaranteed, FDIC-insured/i)).not.toBeInTheDocument();

    // 2. Hit My Goal tab
    fireEvent.click(screen.getByRole('tab', { name: /Hit My Goal/i }));
    expect(screen.getByText(/When Do I Hit My Goal\?/i)).toBeInTheDocument();
    expect(screen.getByText(/Estimated Time to Reach/i)).toBeInTheDocument();

    const goal5kBtn = screen.getByRole('button', { name: /Target goal \$5k/i });
    fireEvent.click(goal5kBtn);
    expect(screen.getByText(/Target Goal: \$5,000.00/i)).toBeInTheDocument();

    // 3. Math & Table tab (Compounding milestones)
    fireEvent.click(screen.getByRole('tab', { name: /Math & Table/i }));
    expect(screen.getByText(/Compounding Tipping Point/i)).toBeInTheDocument();
    expect(screen.getByText(/Rule of 72 Doubling Clock/i)).toBeInTheDocument();

    // 4. Inflation toggle in Hero card
    const inflationBtn = screen.getByRole('button', { name: /Adjust for Inflation/i });
    fireEvent.click(inflationBtn);
    expect(screen.getByText(/In Today's Money:/i)).toBeInTheDocument();
    expect(screen.getByText(/inflation erosion/i)).toBeInTheDocument();
  });

  it('paginates long breakdown tables to 24 rows by default with Previous/Next and Show All controls', () => {
    render(<CalculatorView />);

    const horizonInput = screen.getByLabelText(/How Long/i);
    fireEvent.change(horizonInput, { target: { value: '60' } });

    fireEvent.click(screen.getByRole('tab', { name: /Math & Table/i }));

    expect(screen.getByText(/Showing months 1–24 of 60/i)).toBeInTheDocument();
    expect(screen.getByText(/Page 1 of 3/i)).toBeInTheDocument();
    const tbody = screen.getByRole('table').querySelector('tbody');
    expect(tbody?.querySelectorAll('tr')).toHaveLength(24);

    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    expect(screen.getByText(/Showing months 25–48 of 60/i)).toBeInTheDocument();
    expect(screen.getByText(/Page 2 of 3/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Show All \(60\)/i }));
    expect(screen.getByText(/Showing months 1–60 of 60/i)).toBeInTheDocument();
    expect(tbody?.querySelectorAll('tr')).toHaveLength(60);
  });

  it('resets table pagination to page 1 when horizonMonths shrinks and re-expands', () => {
    render(<CalculatorView />);

    const horizonInput = screen.getByLabelText(/How Long/i);
    fireEvent.change(horizonInput, { target: { value: '60' } });
    fireEvent.click(screen.getByRole('tab', { name: /Math & Table/i }));

    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    expect(screen.getByText(/Page 2 of 3/i)).toBeInTheDocument();

    // Shrink to 12 months, then re-expand back to 60 months
    fireEvent.change(horizonInput, { target: { value: '12' } });
    fireEvent.change(horizonInput, { target: { value: '60' } });

    expect(screen.getByText(/Page 1 of 3/i)).toBeInTheDocument();
    expect(screen.getByText(/Showing months 1–24 of 60/i)).toBeInTheDocument();
  });

  it('labels negative total growth as Projected Loss instead of Free Growth and renders visual growth meter', () => {
    render(<CalculatorView />);

    // Default positive growth shows Free Growth + visual meter
    expect(screen.getByText('Free Growth')).toBeInTheDocument();
    expect(screen.queryByText('Projected Loss')).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Cash versus growth breakdown/i)).toBeInTheDocument();
    expect(screen.getByText(/Your Cash \(/i)).toBeInTheDocument();

    // Switch to investment mode and enter a negative return
    fireEvent.click(screen.getByRole('tab', { name: /Investment Growth/i }));
    fireEvent.change(screen.getByLabelText(/Starting Cash/i), { target: { value: '1000' } });
    fireEvent.change(screen.getByLabelText(/Monthly Contribution/i), { target: { value: '0' } });
    fireEvent.change(screen.getByLabelText(/Projected Annual Return/i), { target: { value: '-10' } });
    fireEvent.change(screen.getByLabelText(/How Long/i), { target: { value: '12' } });

    expect(screen.getByText('Projected Loss')).toBeInTheDocument();
    expect(screen.queryByText('Free Growth')).not.toBeInTheDocument();
    expect(screen.getByText('-$100.00')).toBeInTheDocument();
    expect(screen.getByText(/Projected Loss \(/i)).toBeInTheDocument();
  });

  it('persists calculator inputs across unmount and remount, while honoring preset', () => {
    const { unmount } = render(<CalculatorView storageScope="tester" />);

    fireEvent.click(screen.getByRole('tab', { name: /Investment Growth/i }));
    fireEvent.change(screen.getByLabelText(/Starting Cash/i), { target: { value: '2500' } });
    fireEvent.change(screen.getByLabelText(/Monthly Contribution/i), { target: { value: '250' } });
    fireEvent.change(screen.getByLabelText(/Projected Annual Return/i), { target: { value: '9.5' } });
    fireEvent.change(screen.getByLabelText(/How Long/i), { target: { value: '48' } });
    fireEvent.click(screen.getByRole('tab', { name: /Hit My Goal/i }));
    fireEvent.click(screen.getByRole('button', { name: /Target goal \$25k/i }));
    fireEvent.click(screen.getByRole('button', { name: /Adjust for Inflation/i }));

    unmount();

    // Remounting without preset restores persisted inputs
    const remounted = render(<CalculatorView storageScope="tester" />);
    expect(screen.getByRole('tab', { name: /Investment Growth/i })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByLabelText(/Starting Cash/i)).toHaveValue(2500);
    expect(screen.getByLabelText(/Monthly Contribution/i)).toHaveValue(250);
    expect(screen.getByLabelText(/Projected Annual Return/i)).toHaveValue(9.5);
    expect(screen.getByLabelText(/How Long/i)).toHaveValue(48);
    fireEvent.click(screen.getByRole('tab', { name: /Hit My Goal/i }));
    expect(screen.getByText(/Target Goal: \$25,000.00/i)).toBeInTheDocument();
    expect(screen.getByText(/In Today's Money:/i)).toBeInTheDocument();
    remounted.unmount();

    // Mounting with preset honors preset over stored values
    render(
      <CalculatorView
        storageScope="tester"
        preset={{
          startingAmount: 500,
          monthlyContribution: 50,
          annualRatePercent: 7,
          horizonMonths: 24,
        }}
      />
    );
    expect(screen.getByLabelText(/Starting Cash/i)).toHaveValue(500);
    expect(screen.getByLabelText(/Monthly Contribution/i)).toHaveValue(50);
    expect(screen.getByLabelText(/Projected Annual Return/i)).toHaveValue(7);
    expect(screen.getByLabelText(/How Long/i)).toHaveValue(24);
  });

  it('wraps header controls so the Guide button does not overflow narrow screens', () => {
    render(<CalculatorView />);
    const guideBtn = screen.getByRole('button', { name: /What is Calculators Tab\?/i });
    const header = guideBtn.closest('header');
    expect(header).toHaveClass('flex-wrap');
    expect(guideBtn).toHaveClass('shrink-0');
  });
});
