import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import CalculatorView from './CalculatorView';

describe('CalculatorView Component', () => {
  it('renders default inputs and displays initial calculation', () => {
    render(<CalculatorView />);

    expect(screen.getByText(/High-Yield Savings & CD Calculator/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Starting Principal/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Monthly Contribution/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Investment Horizon/i)).toBeInTheDocument();
    expect(screen.getByText(/Projected Final Balance/i)).toBeInTheDocument();
  });

  it('updates calculation when inputs change', () => {
    render(<CalculatorView />);

    const startInput = screen.getByLabelText(/Starting Principal/i);
    const monthlyInput = screen.getByLabelText(/Monthly Contribution/i);
    const rateInput = screen.getByLabelText(/Annual Interest Rate/i);
    const horizonInput = screen.getByLabelText(/Investment Horizon/i);

    // Apply Reference Check 1: 1000 start, 100/mo, 0% rate, 12 months
    fireEvent.change(startInput, { target: { value: '1000' } });
    fireEvent.change(monthlyInput, { target: { value: '100' } });
    fireEvent.change(rateInput, { target: { value: '0' } });
    fireEvent.change(horizonInput, { target: { value: '12' } });

    expect(screen.getByText('$2,200.00')).toBeInTheDocument();
    expect(screen.getByText('$1,200.00')).toBeInTheDocument();
    expect(screen.getByText('$0.00')).toBeInTheDocument();
  });

  it('applies quick preset scenarios correctly', () => {
    render(<CalculatorView />);

    const refCheckBtn = screen.getByText(/Contract Reference Check \(12%\)/i);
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

  it('allows negative rates in investment mode', () => {
    render(<CalculatorView />);

    const investmentTab = screen.getByRole('tab', { name: /Investment Growth/i });
    fireEvent.click(investmentTab);

    const rateInput = screen.getByLabelText(/Projected Annual Return/i);
    fireEvent.change(rateInput, { target: { value: '-10' } });

    const startInput = screen.getByLabelText(/Starting Principal/i);
    fireEvent.change(startInput, { target: { value: '1000' } });

    const monthlyInput = screen.getByLabelText(/Monthly Contribution/i);
    fireEvent.change(monthlyInput, { target: { value: '0' } });

    const horizonInput = screen.getByLabelText(/Investment Horizon/i);
    fireEvent.change(horizonInput, { target: { value: '12' } });

    expect(screen.getByText('$900.00')).toBeInTheDocument();
    expect(screen.getByText('-$100.00')).toBeInTheDocument();
  });

  it('asks for a missing input and rejects a fractional month without showing a projection', () => {
    render(<CalculatorView />);
    const input = screen.getByLabelText(/Investment Horizon/i);
    fireEvent.change(input, { target: { value: '12.5' } });
    expect(screen.getByText('Horizon must be whole months.')).toBeInTheDocument();
    expect(screen.queryByText('Projected Final Balance')).not.toBeInTheDocument();
    fireEvent.change(input, { target: { value: '' } });
    expect(screen.getByText('Horizon must be a valid finite number.')).toBeInTheDocument();
  });

  it('toggles the monthly amortization schedule table', () => {
    render(<CalculatorView />);

    const toggleBtn = screen.getByRole('button', { name: /View Monthly Table/i });
    fireEvent.click(toggleBtn);

    expect(screen.getByText(/Monthly Amortization Schedule/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Hide Monthly Amortization Table/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Hide Monthly Amortization Table/i }));
    expect(screen.queryByText(/Monthly Amortization Schedule/i)).not.toBeInTheDocument();
  });

  it('includes mandatory financial disclosures and non-guarantee notices', () => {
    render(<CalculatorView />);

    expect(screen.getByText(/Mandatory Financial Disclosures & Contract Assumptions/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Effective Annual Rate/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Exclusions/i)).toBeInTheDocument();
    expect(screen.getAllByText(/No Guarantee/i).length).toBeGreaterThanOrEqual(1);
  });

  it('renders 3-way reality check, compounding milestones, goal solver, and inflation toggle', () => {
    render(<CalculatorView />);

    // 1. Where to Put Your Money (3-way comparison)
    expect(screen.getByText(/Where to Put Your Money/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Big Bank/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/High-Yield/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/S&P 500 ETF/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Money Left on the Table/i)).toBeInTheDocument();

    // 2. Compounding milestones
    expect(screen.getByText(/Compounding Tipping Point/i)).toBeInTheDocument();
    expect(screen.getByText(/Rule of 72 Doubling Clock/i)).toBeInTheDocument();

    // 3. Goal Solver
    expect(screen.getByText(/Goal Target Solver/i)).toBeInTheDocument();
    expect(screen.getByText(/Estimated Time to Reach/i)).toBeInTheDocument();

    // Click a different goal chip
    const goal5kBtn = screen.getByRole('button', { name: /Target goal \$5k/i });
    fireEvent.click(goal5kBtn);
    expect(screen.getByText(/Target Goal: \$5,000.00/i)).toBeInTheDocument();

    // 4. Inflation toggle
    const inflationBtn = screen.getByRole('button', { name: /Adjust for Inflation/i });
    fireEvent.click(inflationBtn);
    expect(screen.getByText(/Real Purchasing Power/i)).toBeInTheDocument();
    expect(screen.getByText(/inflation erosion/i)).toBeInTheDocument();
  });

  it('paginates long amortization schedules to 24 rows by default with Previous/Next and Show All controls', () => {
    render(<CalculatorView />);

    const horizonInput = screen.getByLabelText(/Investment Horizon/i);
    fireEvent.change(horizonInput, { target: { value: '60' } });

    fireEvent.click(screen.getByRole('button', { name: /View Monthly Table/i }));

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
});
