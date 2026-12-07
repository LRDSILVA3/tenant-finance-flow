import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { TransactionProvider, useTransactions } from '@/contexts/TransactionContext';
import { api } from '@/services/api';
import { toast } from '@/hooks/use-toast';

vi.mock('@/services/api', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: { id: 'user-123' },
    loading: false,
    signOut: vi.fn(),
  }),
}));

vi.mock('@/hooks/use-toast', () => ({
  toast: vi.fn(),
}));

describe('TransactionContext & Provider', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.get).mockResolvedValue({ transactions: [], orders: [], paymentMethods: [] });
    vi.mocked(api.post).mockResolvedValue({ transaction: { id: 'some-id' } });
    vi.mocked(api.put).mockResolvedValue({ transaction: { id: 'some-id', client_id: 'client-1' } });
    vi.mocked(api.delete).mockResolvedValue({ deleted: true });
  });

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <TransactionProvider>{children}</TransactionProvider>
  );

  it('deve carregar lançamentos financeiros do cliente a partir da API Node', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({
      transactions: [
        {
          id: 'tx-100',
          client_id: 'client-1',
          category_id: 'cat-1',
          type: 'income',
          amount: 250.5,
          description: 'Venda de Teste',
          date: '2026-08-05',
          payment_method: 'pix',
          created_at: new Date().toISOString(),
          transaction_commissions: [],
        },
      ],
    });

    const { result } = renderHook(() => useTransactions(), { wrapper });

    await act(async () => {
      await result.current.loadTransactions('client-1');
    });

    expect(api.get).toHaveBeenCalledWith('/financial/transactions', { clientId: 'client-1' });
    expect(result.current.transactions.length).toBe(1);
    expect(result.current.transactions[0].id).toBe('tx-100');
    expect(result.current.transactions[0].amount).toBe(250.5);
  });

  it('deve adicionar um lançamento financeiro sem comissões', async () => {
    vi.mocked(api.post).mockResolvedValueOnce({
      transaction: {
        id: 'new-tx-id',
        client_id: 'client-1',
        category_id: 'cat-1',
        type: 'income',
        amount: 120.0,
        description: 'Nova Venda',
        date: '2026-08-05',
        payment_method: 'card',
      },
    });

    const { result } = renderHook(() => useTransactions(), { wrapper });

    await act(async () => {
      await result.current.addTransaction({
        clientId: 'client-1',
        categoryId: 'cat-1',
        type: 'income',
        amount: 120.0,
        description: 'Nova Venda',
        date: new Date('2026-08-05T12:00:00'),
        paymentMethod: 'card',
      });
    });

    expect(api.post).toHaveBeenCalledWith(
      '/financial/transactions',
      expect.objectContaining({
        categoryId: 'cat-1',
        type: 'income',
        amount: 120.0,
        description: 'Nova Venda',
        date: '2026-08-05',
        paymentMethod: 'card',
      }),
      { clientId: 'client-1' },
    );
    expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Lançamento salvo',
      }),
    );
  });

  it('deve adicionar um lançamento com comissões de múltiplos colaboradores', async () => {
    vi.mocked(api.post).mockResolvedValueOnce({
      transaction: {
        id: 'tx-with-commissions',
        client_id: 'client-1',
      },
    });

    const { result } = renderHook(() => useTransactions(), { wrapper });

    await act(async () => {
      await result.current.addTransaction({
        clientId: 'client-1',
        categoryId: 'cat-1',
        type: 'income',
        amount: 500.0,
        description: 'Venda com Comissão',
        date: new Date('2026-08-05T12:00:00'),
        paymentMethod: 'card',
        commissions: [
          { collaboratorId: 'colab-1', commissionAmount: 50.0 },
          { collaboratorId: 'colab-2', commissionAmount: 25.0 },
        ],
      });
    });

    expect(api.post).toHaveBeenCalledWith(
      '/financial/transactions',
      expect.objectContaining({
        amount: 500.0,
        commissions: [
          { collaboratorId: 'colab-1', commissionAmount: 50.0 },
          { collaboratorId: 'colab-2', commissionAmount: 25.0 },
        ],
      }),
      { clientId: 'client-1' },
    );
  });

  it('deve carregar formas de pagamento personalizadas do cliente da API Node', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({
      paymentMethods: [
        {
          id: 'pm-1',
          client_id: 'client-1',
          name: 'Boleto Sicredi',
          parent_type: 'boleto',
          created_at: new Date().toISOString(),
        },
      ],
    });

    const { result } = renderHook(() => useTransactions(), { wrapper });

    await act(async () => {
      await result.current.loadCustomPaymentMethods('client-1');
    });

    expect(api.get).toHaveBeenCalledWith('/financial/payment-methods', { clientId: 'client-1' });
    expect(result.current.customPaymentMethods.length).toBe(1);
    expect(result.current.customPaymentMethods[0].name).toBe('Boleto Sicredi');
    expect(result.current.customPaymentMethods[0].parentType).toBe('boleto');
  });

  it('deve criar uma nova forma de pagamento personalizada', async () => {
    vi.mocked(api.post).mockResolvedValueOnce({
      paymentMethod: {
        id: 'pm-2',
        client_id: 'client-1',
        name: 'Pix Inter',
        parent_type: 'pix',
        created_at: new Date().toISOString(),
      },
    });

    const { result } = renderHook(() => useTransactions(), { wrapper });

    await act(async () => {
      const pm = await result.current.addCustomPaymentMethod('client-1', 'Pix Inter', 'pix');
      expect(pm).not.toBeNull();
      expect(pm?.name).toBe('Pix Inter');
    });

    expect(api.post).toHaveBeenCalledWith(
      '/financial/payment-methods',
      { name: 'Pix Inter', parentType: 'pix' },
      { clientId: 'client-1' },
    );
    expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Forma de pagamento adicionada!',
      }),
    );
  });

  it('deve utilizar uma forma de pagamento personalizada ao criar lançamento', async () => {
    vi.mocked(api.post).mockResolvedValueOnce({
      transaction: {
        id: 'tx-with-custom-pm',
        client_id: 'client-1',
      },
    });

    const { result } = renderHook(() => useTransactions(), { wrapper });

    await act(async () => {
      await result.current.addTransaction({
        clientId: 'client-1',
        categoryId: 'cat-1',
        type: 'income',
        amount: 80.0,
        description: 'Venda no Pix Inter',
        date: new Date('2026-08-05T12:00:00'),
        paymentMethod: 'Pix Inter' as any,
      });
    });

    expect(api.post).toHaveBeenCalledWith(
      '/financial/transactions',
      expect.objectContaining({
        categoryId: 'cat-1',
        type: 'income',
        amount: 80.0,
        description: 'Venda no Pix Inter',
        date: '2026-08-05',
        paymentMethod: 'Pix Inter',
      }),
      { clientId: 'client-1' },
    );
  });
});
