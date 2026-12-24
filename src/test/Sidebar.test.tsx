import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Sidebar from '../components/Sidebar';

describe('Sidebar', () => {
  it('renders all navigation items', () => {
    render(<Sidebar currentPage="dashboard" onNavigate={() => {}} />);
    
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Conversations')).toBeInTheDocument();
    expect(screen.getByText('Automations')).toBeInTheDocument();
    expect(screen.getByText('Backends')).toBeInTheDocument();
    expect(screen.getByText('Settings')).toBeInTheDocument();
  });

  it('shows AsterForge branding', () => {
    render(<Sidebar currentPage="dashboard" onNavigate={() => {}} />);
    
    expect(screen.getByText('AsterForge')).toBeInTheDocument();
    expect(screen.getByText('Agent Canvas')).toBeInTheDocument();
  });

  it('calls onNavigate when clicking nav items', async () => {
    const user = userEvent.setup();
    const mockNavigate = vi.fn();
    
    render(<Sidebar currentPage="dashboard" onNavigate={mockNavigate} />);
    
    const conversationsButton = screen.getByText('Conversations');
    await user.click(conversationsButton);
    
    expect(mockNavigate).toHaveBeenCalledWith('conversations');
  });

  it('highlights active page', () => {
    render(<Sidebar currentPage="dashboard" onNavigate={() => {}} />);
    
    const dashboardButton = screen.getByText('Dashboard').closest('button');
    expect(dashboardButton).toHaveClass('bg-indigo-500/10');
  });
});
