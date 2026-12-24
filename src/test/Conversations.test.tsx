import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Conversations from '../pages/Conversations';

describe('Conversations', () => {
  it('renders conversations page', () => {
    render(<Conversations />);
    expect(screen.getByText('Conversations')).toBeInTheDocument();
  });

  it('displays conversation list', () => {
    render(<Conversations />);
    
    expect(screen.getByText('Fix authentication bug in login flow')).toBeInTheDocument();
    expect(screen.getByText('Implement dark mode toggle')).toBeInTheDocument();
    expect(screen.getByText('Update API documentation')).toBeInTheDocument();
  });

  it('shows search input', () => {
    render(<Conversations />);
    expect(screen.getByPlaceholderText('Search conversations...')).toBeInTheDocument();
  });

  it('filters conversations by search query', async () => {
    const user = userEvent.setup();
    render(<Conversations />);
    
    const searchInput = screen.getByPlaceholderText('Search conversations...');
    await user.type(searchInput, 'authentication');
    
    expect(screen.getByText('Fix authentication bug in login flow')).toBeInTheDocument();
    expect(screen.queryByText('Update API documentation')).not.toBeInTheDocument();
  });

  it('shows new conversation button', () => {
    render(<Conversations />);
    expect(screen.getByText('+')).toBeInTheDocument();
  });

  it('displays conversation status badges', () => {
    render(<Conversations />);
    
    expect(screen.getAllByText('active').length).toBeGreaterThan(0);
    expect(screen.getAllByText('completed').length).toBeGreaterThan(0);
  });
});
