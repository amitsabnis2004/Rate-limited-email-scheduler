import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Pagination } from '../src/components/dashboard/Pagination';

describe('Pagination Component', () => {
  it('renders compact pagination correctly with range text and buttons', () => {
    const handlePageChange = vi.fn();
    render(
      <Pagination
        currentPage={1}
        totalPages={4}
        totalItems={37}
        pageSize={10}
        onPageChange={handlePageChange}
        compact
      />
    );

    expect(screen.getByText('1–10 of 37')).toBeDefined();
    const nextButton = screen.getByTitle('Next page');
    fireEvent.click(nextButton);
    expect(handlePageChange).toHaveBeenCalledWith(2);
  });

  it('disables previous button on first page in compact mode', () => {
    render(
      <Pagination
        currentPage={1}
        totalPages={4}
        totalItems={37}
        pageSize={10}
        onPageChange={vi.fn()}
        compact
      />
    );

    const prevButton = screen.getByTitle('Previous page');
    expect(prevButton.hasAttribute('disabled')).toBe(true);
  });

  it('renders full footer pagination with page numbers and rows per page selector', () => {
    const handlePageChange = vi.fn();
    const handlePageSizeChange = vi.fn();

    render(
      <Pagination
        currentPage={2}
        totalPages={5}
        totalItems={45}
        pageSize={10}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
      />
    );

    expect(screen.getByText('11')).toBeDefined();
    expect(screen.getByText('20')).toBeDefined();
    expect(screen.getByText('45')).toBeDefined();

    // Clicking page 3 button
    const page3Btn = screen.getByText('3');
    fireEvent.click(page3Btn);
    expect(handlePageChange).toHaveBeenCalledWith(3);
  });
});
