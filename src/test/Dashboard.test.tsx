import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import Dashboard from '../pages/Dashboard';

describe('Dashboard', () => {
  it('renders dashboard header', () => {
    render(<Dashboard />);
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Welcome back. Here\'s what\'s happening with your agents.')).toBeInTheDocument();
  });

  it('displays all stat cards', () => {
    render(<Dashboard />);
    
    expect(screen.getByText('Total Conversations')).toBeInTheDocument();
    expect(screen.getByText('Active Agents')).toBeInTheDocument();
    expect(screen.getByText('Automations Run')).toBeInTheDocument();
    expect(screen.getByText('Success Rate')).toBeInTheDocument();
  });

  it('shows correct stat values', () => {
    render(<Dashboard />);
    
    expect(screen.getByText('156')).toBeInTheDocument(); // total conversations
    expect(screen.getByText('3')).toBeInTheDocument(); // active agents
    expect(screen.getByText('88')).toBeInTheDocument(); // automations run
    expect(screen.getByText('94%')).toBeInTheDocument(); // success rate
  });

  it('shows conversation activity section', () => {
    render(<Dashboard />);
    expect(screen.getByText('Conversation Activity')).toBeInTheDocument();
    expect(screen.getByText('Last 7 days')).toBeInTheDocument();
  });

  it('shows agent usage section', () => {
    render(<Dashboard />);
    expect(screen.getByText('Agent Usage')).toBeInTheDocument();
    expect(screen.getByText('Distribution by type')).toBeInTheDocument();
  });

  it('displays active agents list', () => {
    render(<Dashboard />);
    expect(screen.getByText('Active Agents')).toBeInTheDocument();
    expect(screen.getByText('CodeReviewer')).toBeInTheDocument();
    expect(screen.getByText('BugHunter')).toBeInTheDocument();
  });

  it('displays recent conversations', () => {
    render(<Dashboard />);
    expect(screen.getByText('Recent Conversations')).toBeInTheDocument();
    expect(screen.getByText('Fix authentication bug in login flow')).toBeInTheDocument();
  });

  it('displays active automations', () => {
    render(<Dashboard />);
    expect(screen.getByText('Active Automations')).toBeInTheDocument();
    expect(screen.getByText('Daily Code Review')).toBeInTheDocument();
  });
});
