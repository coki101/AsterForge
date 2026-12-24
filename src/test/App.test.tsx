import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

describe('App', () => {
  it('renders without crashing', () => {
    render(<App />);
    expect(document.body).toBeTruthy();
  });

  it('shows Dashboard by default', () => {
    render(<App />);
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Welcome back. Here\'s what\'s happening with your agents.')).toBeInTheDocument();
  });

  it('navigates to Conversations page', async () => {
    const user = userEvent.setup();
    render(<App />);
    
    const conversationsButton = screen.getByText('Conversations');
    await user.click(conversationsButton);
    
    expect(screen.getByText('Conversations')).toBeInTheDocument();
  });

  it('navigates to Automations page', async () => {
    const user = userEvent.setup();
    render(<App />);
    
    const automationsButton = screen.getByText('Automations');
    await user.click(automationsButton);
    
    expect(screen.getByText('Manage scheduled tasks and event-driven workflows')).toBeInTheDocument();
  });

  it('navigates to Backends page', async () => {
    const user = userEvent.setup();
    render(<App />);
    
    const backendsButton = screen.getByText('Backends');
    await user.click(backendsButton);
    
    expect(screen.getByText('Manage your agent server connections and infrastructure')).toBeInTheDocument();
  });

  it('navigates to Settings page', async () => {
    const user = userEvent.setup();
    render(<App />);
    
    const settingsButton = screen.getByText('Settings');
    await user.click(settingsButton);
    
    expect(screen.getByText('Configure your Agent Canvas preferences')).toBeInTheDocument();
  });
});
