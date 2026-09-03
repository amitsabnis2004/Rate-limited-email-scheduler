import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ComposeModal } from '../src/components/compose/ComposeModal';

describe('ComposeModal Component', () => {
  it('renders all form input fields and action buttons', () => {
    render(<ComposeModal onClose={vi.fn()} onSubmit={vi.fn()} defaultSender="oliver@domain.io" />);

    expect(screen.getByText('Compose New Email')).toBeDefined();
    expect(screen.getByText('oliver@domain.io')).toBeDefined();
    expect(screen.getByPlaceholderText('Subject')).toBeDefined();
    expect(screen.getAllByRole('textbox').length).toBeGreaterThanOrEqual(3);
    expect(screen.getByText('Upload List')).toBeDefined();
    expect(screen.getByText('Send')).toBeDefined();
  });

  it('allows adding manual recipient emails by pressing Enter', async () => {
    render(<ComposeModal onClose={vi.fn()} onSubmit={vi.fn()} />);

    const toInput = screen.getByPlaceholderText('recipient@example.com');
    fireEvent.change(toInput, { target: { value: 'testlead@reachinbox.ai' } });
    fireEvent.keyDown(toInput, { key: 'Enter', code: 'Enter' });

    await waitFor(() => {
      expect(screen.getByText('testlead@reachinbox.ai')).toBeDefined();
    });
  });

  it('displays validation error if attempting to submit without recipients', async () => {
    render(<ComposeModal onClose={vi.fn()} onSubmit={vi.fn()} />);

    const sendButton = screen.getByText('Send');
    fireEvent.click(sendButton);

    await waitFor(() => {
      expect(
        screen.getByText('Please provide at least one recipient email address or upload a leads list.')
      ).toBeDefined();
    });
  });
});
