/* eslint-disable @typescript-eslint/no-explicit-any */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { TransactionProvider, useTransactions } from '@/contexts/TransactionContext';
import { api } from '@/services/api';
import { toast } from '@/hooks/use-toast';

const mockUser = { id: 'user-123', email: 'ana.brentano@loja.com' };

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: mockUser,
    loading: false,
  }),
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

describe('Order & Transaction Synchronization on Deletion', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(api.get).mockImplementation(async (endpoint: string) => {
      if (endpoint.includes('/financial/orders-summary')) {
        return {
          orders: [
            {
              id: 'order-101',
              client_id: 'client-1',
              order_number: 'PED-998877',
              customer_id: 'cust-1',
              status: 'completed',
              subtotal_amount: 150,
              discount_amount: 0,
              total_amount: 150,
              payment_method: 'crediario',
              payment_status: 'pending',
              transaction_id: 'tx-101',
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
              items: [
                {
                  id: 'item-101',
                  order_id: 'order-101',
                  product_id: 'prod-101',
                  quantity: 2,
                  unit_price: 75,
                  cost_price: 30,
                  total_price: 150,
                  created_at: new Date().toISOString(),
                  product_name: 'Calça Jeans',
                  product_sku: 'CALC-1',
                },
              ],
            },
          ],
        };
      }
      if (endpoint.includes('/financial/transactions')) {
        return {
          transactions: [
            {
              id: 'tx-101',
              client_id: 'client-1',
              description: 'Venda Crediário #PED-998877',
              amount: 150,
              date: new Date().toISOString().split('T')[0],
              status: 'pending',
              type: 'income',
              payment_method: 'crediario',
              order_id: 'order-101',
              created_at: new Date().toISOString(),
              transaction_commissions: [],
            },
          ],
        };
      }
      return {};
    });

    vi.mocked(api.delete).mockResolvedValue({
      deleted: true,
      cancelledOrderId: 'order-101',
      cancelledOrderNumber: 'PED-998877',
    });
  });

  it('deve cancelar o pedido vinculado e estornar o estoque ao excluir o lançamento financeiro', async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <TransactionProvider>{children}</TransactionProvider>
    );

    const { result } = renderHook(() => useTransactions(), { wrapper });

    await act(async () => {
      await result.current.loadOrders('client-1');
      await result.current.loadTransactions('client-1');
    });

    await act(async () => {
      await result.current.deleteTransaction('tx-101', 'single');
    });

    expect(api.delete).toHaveBeenCalledWith(
      '/financial/transactions/tx-101?recurringOption=single',
      { clientId: 'client-1' },
    );

    expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Lançamento excluído e pedido cancelado',
      }),
    );
  });
});
