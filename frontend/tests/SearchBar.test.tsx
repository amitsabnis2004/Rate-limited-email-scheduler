import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { SearchBar } from '../src/components/dashboard/SearchBar';

describe('SearchBar Component', () => {
  it('renders search input with placeholder', () => {
    render(<SearchBar onSearch={vi.fn()} onRefresh={vi.fn()} />);
    expect(screen.getByPlaceholderText('Search')).toBeDefined();
  });

  it('debounces search input and calls onSearch with query', async () => {
    const handleSearch = vi.fn();
    render(<SearchBar onSearch={handleSearch} onRefresh={vi.fn()} />);

    const input = screen.getByPlaceholderText('Search');
    fireEvent.change(input, { target: { value: 'Growth outreach' } });

    await waitFor(
      () => {
        expect(handleSearch).toHaveBeenCalledWith('Growth outreach');
      },
      { timeout: 800 }
    );
  });

  it('triggers onRefresh callback when refresh button is clicked', () => {
    const handleRefresh = vi.fn();
    render(<SearchBar onSearch={vi.fn()} onRefresh={handleRefresh} />);

    const refreshButton = screen.getByTitle('Refresh list');
    fireEvent.click(refreshButton);

    expect(handleRefresh).toHaveBeenCalledTimes(1);
  });
});
