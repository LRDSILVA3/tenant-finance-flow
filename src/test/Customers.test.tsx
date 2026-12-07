import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Customers } from '@/components/customers/Customers';
import { useFinance } from '@/contexts/FinanceContext';
import { api } from '@/services/api';
import { toast } from '@/hooks/use-toast';

vi.mock('@/contexts/FinanceContext', () => ({
  useFinance: vi.fn(),
}));

vi.mock('@/hooks/use-toast', () => ({
  toast: vi.fn(),
}));

vi.mock('@/services/api', () => ({
  ApiError: class ApiError extends Error {
    status: number;
    constructor(message: string, status: number) {
      super(message);
      this.status = status;
    }
  },
  api: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('Customers CRM Component', () => {
  const mockReloadContextCustomers = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(useFinance).mockReturnValue({
      currentClient: { id: 'client-123', name: 'Empresa Teste' },
      loadCustomers: mockReloadContextCustomers,
      transactions: [],
    } as any);

    vi.mocked(api.get).mockResolvedValue({
      customers: [
        {
          id: 'cust-10',
          client_id: 'client-123',
          name: 'Ana Souza',
          phone: '(11) 98888-8888',
          email: 'ana@souza.com',
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        {
          id: 'cust-20',
          client_id: 'client-123',
          name: 'Bruno Lima',
          phone: '',
          email: 'bruno@lima.com',
          is_active: false,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ],
    });
    vi.mocked(api.post).mockResolvedValue({ customer: { id: 'cust-new' } });
    vi.mocked(api.put).mockResolvedValue({ customer: { id: 'cust-10' } });
    vi.mocked(api.delete).mockResolvedValue({});
  });

  it('deve carregar e renderizar a listagem de clientes', async () => {
    render(<Customers />);

    await waitFor(() => {
      expect(screen.getAllByText('Ana Souza').length).toBeGreaterThan(0);
    });

    expect(screen.queryByText('Bruno Lima')).toBeNull();
  });

  it('deve permitir filtrar clientes por busca textual', async () => {
    render(<Customers />);

    await waitFor(() => {
      expect(screen.getAllByText('Ana Souza').length).toBeGreaterThan(0);
    });

    const searchInput = screen.getByPlaceholderText(/Buscar por nome/i);

    fireEvent.change(searchInput, { target: { value: 'Inexistente' } });
    expect(screen.queryByText('Ana Souza')).toBeNull();

    fireEvent.change(searchInput, { target: { value: '' } });
    expect(screen.getAllByText('Ana Souza').length).toBeGreaterThan(0);
  });

  it('deve exibir erros de validação no formulário ao tentar cadastrar cliente vazio', async () => {
    render(<Customers />);

    await waitFor(() => {
      expect(screen.getAllByText('Ana Souza').length).toBeGreaterThan(0);
    });

    const addBtn = screen.getByRole('button', { name: /Novo Cliente/i });
    fireEvent.click(addBtn);

    const saveBtn = screen.getByRole('button', { name: /Salvar/i });
    fireEvent.click(saveBtn);

    expect(screen.getByText('Nome é obrigatório.')).toBeInTheDocument();
  });

  it('deve cadastrar um novo cliente com sucesso e recarregar os dados', async () => {
    render(<Customers />);

    await waitFor(() => {
      expect(screen.getAllByText('Ana Souza').length).toBeGreaterThan(0);
    });

    const addBtn = screen.getByRole('button', { name: /Novo Cliente/i });
    fireEvent.click(addBtn);

    fireEvent.change(screen.getByLabelText(/Nome \*/i), { target: { value: 'Carlos Magno' } });
    fireEvent.change(screen.getByLabelText(/Email/i), { target: { value: 'carlos@magno.com' } });
    fireEvent.change(screen.getByLabelText(/Telefone \/ WhatsApp/i), { target: { value: '(11) 97777-7777' } });

    const saveBtn = screen.getByRole('button', { name: /Salvar/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        '/customers',
        expect.objectContaining({
          name: 'Carlos Magno',
          email: 'carlos@magno.com',
          phone: '(11) 97777-7777',
        }),
        { clientId: 'client-123' },
      );
      expect(mockReloadContextCustomers).toHaveBeenCalledWith('client-123');
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Cliente cadastrado com sucesso!',
        }),
      );
    });
  });
});
