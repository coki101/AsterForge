import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import Backends from '../pages/Backends';

describe('Backends', () => {
  it('renders backends page', () => {
    render(<Backends />);
    expect(screen.getByText('Backends')).toBeInTheDocument();
    expect(screen.getByText('Manage your agent server connections and infrastructure')).toBeInTheDocument();
  });

  it('displays all backends', () => {
    render(<Backends />);
    
    expect(screen.getByText('Local Docker')).toBeInTheDocument();
    expect(screen.getByText('Cloud VM (US-East)')).toBeInTheDocument();
    expect(screen.getByText('Remote Server')).toBeInTheDocument();
    expect(screen.getByText('OpenHands Cloud')).toBeInTheDocument();
  });

  it('shows backend URLs', () => {
    render(<Backends />);
    
    expect(screen.getByText('http://localhost:8000')).toBeInTheDocument();
    expect(screen.getByText('https://agent-server.us-east.example.com')).toBeInTheDocument();
  });

  it('displays add backend button', () => {
    render(<Backends />);
    expect(screen.getByText('Add Backend')).toBeInTheDocument();
  });

  it('shows info banner', () => {
    render(<Backends />);
    expect(screen.getByText(/You can run agents on multiple backends simultaneously/)).toBeInTheDocument();
  });

  it('displays backend status', () => {
    render(<Backends />);
    
    expect(screen.getAllByText('connected').length).toBeGreaterThan(0);
    expect(screen.getAllByText('error').length).toBeGreaterThan(0);
  });
});
