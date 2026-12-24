import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import Automations from '../pages/Automations';

describe('Automations', () => {
  it('renders automations page', () => {
    render(<Automations />);
    expect(screen.getByText('Automations')).toBeInTheDocument();
    expect(screen.getByText('Manage scheduled tasks and event-driven workflows')).toBeInTheDocument();
  });

  it('displays all automations', () => {
    render(<Automations />);
    
    expect(screen.getByText('Daily Code Review')).toBeInTheDocument();
    expect(screen.getByText('Issue Decomposer')).toBeInTheDocument();
    expect(screen.getByText('Slack Report Generator')).toBeInTheDocument();
    expect(screen.getByText('Dependency Update Checker')).toBeInTheDocument();
  });

  it('shows automation descriptions', () => {
    render(<Automations />);
    
    expect(screen.getByText('Automatically review all PRs opened in the last 24 hours')).toBeInTheDocument();
    expect(screen.getByText('Break down complex GitHub issues into sub-tasks')).toBeInTheDocument();
  });

  it('displays new automation button', () => {
    render(<Automations />);
    expect(screen.getByText('New Automation')).toBeInTheDocument();
  });

  it('shows filter buttons', () => {
    render(<Automations />);
    
    expect(screen.getByText('All')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(screen.getByText('Paused')).toBeInTheDocument();
    expect(screen.getByText('Error')).toBeInTheDocument();
  });

  it('displays automation stats', () => {
    render(<Automations />);
    
    expect(screen.getByText('45 runs')).toBeInTheDocument();
    expect(screen.getByText('98% success')).toBeInTheDocument();
  });
});
