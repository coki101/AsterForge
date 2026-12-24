import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Settings from '../pages/Settings';

describe('Settings', () => {
  it('renders settings page', () => {
    render(<Settings />);
    expect(screen.getByText('Settings')).toBeInTheDocument();
    expect(screen.getByText('Configure your Agent Canvas preferences')).toBeInTheDocument();
  });

  it('displays all settings tabs', () => {
    render(<Settings />);
    
    expect(screen.getByText('LLM Profiles')).toBeInTheDocument();
    expect(screen.getByText('Appearance')).toBeInTheDocument();
    expect(screen.getByText('Notifications')).toBeInTheDocument();
    expect(screen.getByText('Security')).toBeInTheDocument();
  });

  it('shows LLM profiles by default', () => {
    render(<Settings />);
    
    expect(screen.getByText('Default')).toBeInTheDocument();
    expect(screen.getByText('GPT-4o')).toBeInTheDocument();
    expect(screen.getByText('Gemini Pro')).toBeInTheDocument();
  });

  it('navigates to Appearance tab', async () => {
    const user = userEvent.setup();
    render(<Settings />);
    
    const appearanceTab = screen.getByText('Appearance');
    await user.click(appearanceTab);
    
    expect(screen.getByText('Theme')).toBeInTheDocument();
    expect(screen.getByText('Accent Color')).toBeInTheDocument();
  });

  it('navigates to Notifications tab', async () => {
    const user = userEvent.setup();
    render(<Settings />);
    
    const notificationsTab = screen.getByText('Notifications');
    await user.click(notificationsTab);
    
    expect(screen.getByText('Agent completion')).toBeInTheDocument();
    expect(screen.getByText('Automation results')).toBeInTheDocument();
  });

  it('navigates to Security tab', async () => {
    const user = userEvent.setup();
    render(<Settings />);
    
    const securityTab = screen.getByText('Security');
    await user.click(securityTab);
    
    expect(screen.getByText('API Key')).toBeInTheDocument();
    expect(screen.getByText('Sandbox mode')).toBeInTheDocument();
  });

  it('shows save button', () => {
    render(<Settings />);
    expect(screen.getByText('Save Changes')).toBeInTheDocument();
  });
});
