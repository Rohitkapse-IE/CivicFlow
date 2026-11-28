import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import App from '../App.jsx';
import { demoLogin, demoLogout, resetDemoDatabase } from '../services/dataService.js';

function renderAt(path) {
  window.history.pushState({}, '', path);
  return render(<App />);
}

describe('Application Routing, Anonymous Reporting & RBAC Enforcement', () => {
  beforeEach(() => {
    localStorage.clear();
    resetDemoDatabase();
    demoLogout();
  });

  it('renders Privacy-First CivicFlow Landing Page with Report and Track CTAs', async () => {
    renderAt('/');
    expect(await screen.findByText(/Better streets\./i)).toBeInTheDocument();
    expect(screen.getAllByText(/Report an Issue/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Track Complaint/i).length).toBeGreaterThan(0);
    expect(await screen.findByText(/Anonymous Reports/i)).toBeInTheDocument();
  });

  it('allows guest anonymous reporting on /report without login and triggers live Privacy Shield PII warning + redaction', async () => {
    renderAt('/report');
    expect(await screen.findByText(/Step 1: What happened\?/i)).toBeInTheDocument();

    const descInput = screen.getByLabelText(/Description/i);
    fireEvent.change(descInput, {
      target: { value: 'Overflowing bin near market. Call me at 9876543210 or test@mail.com.' },
    });

    expect(
      await screen.findByText(/Privacy Shield Warning: Possible Personal Info Detected/i)
    ).toBeInTheDocument();

    const redactBtn = screen.getByRole('button', { name: /Redact Detected Info/i });
    fireEvent.click(redactBtn);

    expect(descInput.value).not.toContain('9876543210');
    expect(descInput.value).not.toContain('test@mail.com');
    expect(descInput.value).toContain('[REDACTED PHONE]');
  });

  it('blocks unauthenticated users from /admin/dashboard and redirects to authority login', async () => {
    renderAt('/admin/dashboard');
    expect(await screen.findByText(/Authority Operations Sign In/i)).toBeInTheDocument();
  });

  it('allows authenticated admin access to /admin/dashboard', async () => {
    demoLogin('admin@demo.local', 'demo');
    renderAt('/admin/dashboard');
    expect(await screen.findByText(/AI-Generated Operational Insights/i)).toBeInTheDocument();
  });

  it('supports dual-token tracking on /track and shows complaint status timeline', async () => {
    renderAt('/track');
    const idInput = await screen.findByPlaceholderText(/Tracking ID/i);
    const codeInput = screen.getByPlaceholderText(/Secret Access Code/i);

    fireEvent.change(idInput, { target: { value: 'CF-2026-RD4821A9' } });
    fireEvent.change(codeInput, { target: { value: 'DEMO-RD48-2026-FLOW' } });
    fireEvent.click(screen.getByRole('button', { name: /Track Status/i }));

    expect(await screen.findByText(/Deep pothole near Central Market bus stop/i)).toBeInTheDocument();
    expect(screen.getByText(/Status History/i)).toBeInTheDocument();
  });
});
