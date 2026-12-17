import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  buildInstallmentSchedule,
  cancelOrderLinkedTransactions,
  formatPaymentMethodDisplay,
  inferOrderInstallments,
} from '@/utils/orderInstallments';

const mockRows: Array<{ id: string; status: string }> = [
  { id: 'tx-1', status: 'paid' },
  { id: 'tx-2', status: 'pending' },
  { id: 'tx-3', status: 'pending' },
];

const deleteInMock = vi.fn().mockResolvedValue({ error: null });

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        or: vi.fn().mockResolvedValue({ data: mockRows, error: null }),
      })),
      delete: vi.fn(() => ({
        in: deleteInMock,
      })),
    })),
  },
}));

describe('orderInstallments (Parcelamento no Cartão & Cancelamento Seguro)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('divide o valor em parcelas mensais futuras ajustando centavos na última parcela', () => {
    const start = new Date(2026, 0, 15); // 15 Jan 2026
    const slices = buildInstallmentSchedule({
      totalAmount: 100,
      installments: 3,
      firstDate: start,
      firstStatus: 'pending',
    });

    expect(slices).toHaveLength(3);
    expect(slices[0].amount).toBe(33.33);
    expect(slices[1].amount).toBe(33.33);
    expect(slices[2].amount).toBe(33.34);

    // Cada parcela em um mês consecutivo
    expect(slices[0].date.getMonth()).toBe(0); // Jan
    expect(slices[1].date.getMonth()).toBe(1); // Fev
    expect(slices[2].date.getMonth()).toBe(2); // Mar

    expect(slices.every((s) => s.status === 'pending')).toBe(true);
  });

  it('mantém a 1ª parcela paga e as futuras pendentes quando firstStatus = paid', () => {
    const slices = buildInstallmentSchedule({
      totalAmount: 200,
      installments: 2,
      firstDate: new Date(2026, 2, 10),
      firstStatus: 'paid',
    });

    expect(slices[0].status).toBe('paid');
    expect(slices[1].status).toBe('pending');
    expect(slices[1].date.getMonth()).toBe(3); // Abril
  });

  it('remove apenas parcelas pendentes por padrão ao cancelar pedido (removePaid = false)', async () => {
    const res = await cancelOrderLinkedTransactions({
      orderId: 'order-1',
      legacyTransactionId: 'tx-1',
      removePaid: false,
    });

    expect(deleteInMock).toHaveBeenCalledWith('id', ['tx-2', 'tx-3']);
    expect(res).toEqual({ deletedCount: 2, keptPaidCount: 1 });
  });

  it('remove todas as parcelas (inclusive recebidas) quando removePaid = true', async () => {
    const res = await cancelOrderLinkedTransactions({
      orderId: 'order-1',
      legacyTransactionId: 'tx-1',
      removePaid: true,
    });

    expect(deleteInMock).toHaveBeenCalledWith('id', ['tx-1', 'tx-2', 'tx-3']);
    expect(res).toEqual({ deletedCount: 3, keptPaidCount: 0 });
  });

  it('formata forma de pagamento traduzindo card e exibindo parcelas (Nx ou i/N)', () => {
    expect(formatPaymentMethodDisplay('card')).toBe('Cartão');
    expect(formatPaymentMethodDisplay('card', { installments: 3 })).toBe('Cartão (3x)');
    expect(
      formatPaymentMethodDisplay('card', { description: 'Venda Cartão #PED-1 (2/3) - Maria' }),
    ).toBe('Cartão (2/3)');
    expect(
      formatPaymentMethodDisplay('crediario', { notes: '[Parcelado em 4x]' }),
    ).toBe('Crediário (4x)');

    const inferred = inferOrderInstallments(
      { id: 'ord-1', orderNumber: 'PED-1', notes: null },
      [
        { id: 't1', orderId: 'ord-1', reference: 'PED-1 - 1/3' },
        { id: 't2', orderId: 'ord-1', reference: 'PED-1 - 2/3' },
        { id: 't3', orderId: 'ord-1', reference: 'PED-1 - 3/3' },
      ],
    );
    expect(inferred).toBe(3);
  });
});
