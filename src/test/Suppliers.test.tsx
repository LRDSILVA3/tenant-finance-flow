import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Suppliers } from '@/components/suppliers/Suppliers';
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
  api: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('Suppliers CRM Component', () => {
  const mockReloadContextSuppliers = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(useFinance).mockReturnValue({
      currentClient: { id: 'client-123', name: 'Empresa Teste' },
      loadSuppliers: mockReloadContextSuppliers,
      transactions: [],
    } as any);

    vi.mocked(api.get).mockResolvedValue({
      suppliers: [
        {
          id: 'supp-10',
          client_id: 'client-123',
          name: 'Distribuidora Alpha',
          contact_info: 'Telefone: (11) 98888-8888',
        },
        {
          id: 'supp-20',
          client_id: 'client-123',
          name: 'Fornecedor XYZ',
          contact_info: 'Email: contato@xyz.com',
        },
      ],
    });
    vi.mocked(api.post).mockResolvedValue({ supplier: { id: 'supp-new' } });
    vi.mocked(api.put).mockResolvedValue({ supplier: { id: 'supp-10' } });
    vi.mocked(api.delete).mockResolvedValue({});
  });

  it('deve carregar e renderizar a listagem de fornecedores', async () => {
    render(<Suppliers />);

    await waitFor(() => {
      expect(screen.getByText('Distribuidora Alpha')).toBeInTheDocument();
      expect(screen.getByText('Fornecedor XYZ')).toBeInTheDocument();
    });
  });

  it('deve permitir filtrar fornecedores por busca textual', async () => {
    render(<Suppliers />);

    await waitFor(() => {
      expect(screen.getByText('Distribuidora Alpha')).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText('Buscar fornecedor por nome ou contato...');

    fireEvent.change(searchInput, { target: { value: 'Inexistente' } });
    expect(screen.queryByText('Distribuidora Alpha')).toBeNull();

    fireEvent.change(searchInput, { target: { value: '' } });
    expect(screen.getByText('Distribuidora Alpha')).toBeInTheDocument();
  });

  it('deve exibir erros de validação no formulário ao tentar cadastrar fornecedor sem nome', async () => {
    render(<Suppliers />);

    await waitFor(() => {
      expect(screen.getByText('Distribuidora Alpha')).toBeInTheDocument();
    });

    const addBtn = screen.getByRole('button', { name: /Novo Fornecedor/i });
    fireEvent.click(addBtn);

    const saveBtn = screen.getByRole('button', { name: 'Salvar Fornecedor' });
    fireEvent.click(saveBtn);

    expect(screen.getByText('Nome é obrigatório')).toBeInTheDocument();
  });

  it('deve cadastrar um novo fornecedor com sucesso e recarregar os dados', async () => {
    render(<Suppliers />);

    await waitFor(() => {
      expect(screen.getByText('Distribuidora Alpha')).toBeInTheDocument();
    });

    const addBtn = screen.getByRole('button', { name: /Novo Fornecedor/i });
    fireEvent.click(addBtn);

    fireEvent.change(screen.getByLabelText(/Nome do Fornecedor/i), { target: { value: 'Fornecedora Premium' } });
    fireEvent.change(screen.getByLabelText(/Informações de Contato/i), { target: { value: '(11) 97777-7777' } });

    const saveBtn = screen.getByRole('button', { name: 'Salvar Fornecedor' });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        '/catalog/suppliers',
        expect.objectContaining({
          name: 'Fornecedora Premium',
          contactInfo: '(11) 97777-7777',
        }),
        { clientId: 'client-123' },
      );
      expect(mockReloadContextSuppliers).toHaveBeenCalledWith('client-123');
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Fornecedor cadastrado com sucesso!',
        }),
      );
    });
  });

  it('deve editar um fornecedor com sucesso', async () => {
    render(<Suppliers />);

    await waitFor(() => {
      expect(screen.getByText('Distribuidora Alpha')).toBeInTheDocument();
    });

    const editBtns = screen.getAllByRole('button').filter(el => el.querySelector('svg.lucide-pencil'));
    fireEvent.click(editBtns[0]);

    const nameInput = screen.getByLabelText(/Nome do Fornecedor/i);
    fireEvent.change(nameInput, { target: { value: 'Distribuidora Alpha Modificada' } });

    const saveBtn = screen.getByRole('button', { name: 'Salvar Fornecedor' });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith(
        '/catalog/suppliers/supp-10',
        expect.objectContaining({ name: 'Distribuidora Alpha Modificada' }),
        { clientId: 'client-123' },
      );
      expect(mockReloadContextSuppliers).toHaveBeenCalledWith('client-123');
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Fornecedor atualizado com sucesso!',
        }),
      );
    });
  });
});
