import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { TransactionDialog } from '@/components/transactions/TransactionDialog';
import { Orders } from '@/components/orders/Orders';
import { StorePos } from '@/components/pos/StorePos';
import { ServiceOrderDialog } from '@/components/service-orders/ServiceOrderDialog';
import { Inventory } from '@/components/inventory/Inventory';
import { useFinance } from '@/contexts/FinanceContext';
import { useTransactions } from '@/contexts/TransactionContext';

vi.mock('@/contexts/FinanceContext', () => ({
  useFinance: vi.fn(),
}));

vi.mock('@/contexts/TransactionContext', async () => {
  const actual = await vi.importActual<any>('@/contexts/TransactionContext');
  return {
    ...actual,
    useTransactions: vi.fn(),
  };
});

vi.mock('@/hooks/useFeatureAccess', () => ({
  useFeatureAccess: () => ({
    hasFeature: () => true,
    isSubscriptionActive: true,
  }),
}));

vi.mock('@/hooks/use-toast', () => ({
  toast: vi.fn(),
}));

vi.mock('@/components/orders/OrderReceiptDialog', () => ({
  OrderReceiptDialog: () => null,
}));

vi.mock('@/components/orders/OrderPdf', () => ({
  generateOrderPdf: vi.fn(),
}));

vi.mock('@/components/inventory/ProductDialog', () => ({
  ProductDialog: () => null,
}));

vi.mock('@/components/schedule/ServiceTypeDialog', () => ({
  ServiceTypeDialog: () => null,
}));

vi.mock('@/components/customers/VehicleDialog', () => ({
  VehicleDialog: () => null,
}));

const mockAddTransaction = vi.fn();

const mockProducts = [
  {
    id: 'prod-1',
    client_id: 'client-1',
    name: 'Perfume Teste 100ml',
    sku: 'PERF-001',
    cost_price: 50,
    sale_price: 100,
    current_stock: 10,
    min_stock: 1,
    category: 'Cosméticos',
  },
];

const mockCategories = [
  { id: 'cat-1', code: '1.01', name: 'Venda de Produtos', type: 'income' as const, parentId: null },
  { id: 'cat-2', code: '1.02', name: 'Serviços Prestados', type: 'income' as const, parentId: null },
];

const createQueryChain = (selectData: any = [], singleInsertData: any = null) => {
  const chain: any = {
    select: vi.fn().mockReturnThis(),
    insert: vi.fn(() => ({
      select: vi.fn(() => ({
        single: vi.fn().mockResolvedValue({ data: singleInsertData, error: null }),
      })),
      then: (resolve: any) => resolve({ data: singleInsertData, error: null }),
    })),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    or: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({
      data: Array.isArray(selectData) ? selectData[0] : selectData,
      error: null,
    }),
    then: (resolve: any) =>
      resolve({
        data: selectData,
        error: null,
        count: Array.isArray(selectData) ? selectData.length : 0,
      }),
  };
  return chain;
};

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    channel: vi.fn().mockReturnValue({
      on: vi.fn().mockReturnThis(),
      subscribe: vi.fn().mockReturnThis(),
      unsubscribe: vi.fn(),
      track: vi.fn(),
      send: vi.fn(),
    }),
    removeChannel: vi.fn(),
    from: vi.fn((table: string) => {
      if (table === 'products') return createQueryChain(mockProducts);
      if (table === 'orders') return createQueryChain([], { id: 'ord-new-1', order_number: 'PED-0001' });
      if (table === 'service_orders') return createQueryChain([], { id: 'os-new-1', os_number: 'OS-0001' });
      if (table === 'categories') return createQueryChain([{ id: 'cat-1' }]);
      return createQueryChain([]);
    }),
  },
}));

async function selectRadixOption(trigger: HTMLElement, optionText: string | RegExp) {
  fireEvent.keyDown(trigger, { key: 'ArrowDown', code: 'ArrowDown' });
  const opt = await screen.findByRole('option', { name: optionText });
  fireEvent.click(opt);
}

describe('Parcelamento em Todas as Telas (Lançamento, Pedidos, PDV, OS)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    let txSeq = 1;
    mockAddTransaction.mockImplementation(async (tx: any) => ({
      ...tx,
      id: `tx-created-${txSeq++}`,
    }));

    const financeMock: any = {
      currentClient: { id: 'client-1', name: 'Loja Teste', businessSegment: 'full' },
      businessSegment: 'full',
      categories: mockCategories,
      financeCategories: mockCategories,
      transactions: [],
      collaborators: [],
      customers: [{ id: 'cust-1', name: 'Maria Teste', phone: '11999999999' }],
      suppliers: [],
      orders: [],
      customPaymentMethods: [],
      userSettings: { enablePaymentMethods: true, enableCommission: false },
      addTransaction: mockAddTransaction,
      updateTransaction: vi.fn(),
      loadTransactions: vi.fn().mockResolvedValue(undefined),
      loadOrders: vi.fn().mockResolvedValue(undefined),
      loadCustomers: vi.fn().mockResolvedValue(undefined),
      refreshNotifications: vi.fn(),
      addCollaborator: vi.fn(),
      language: 'pt',
      t: {
        newTransaction: 'Novo Lançamento',
        editTransaction: 'Editar Lançamento',
        income: 'Entrada',
        expense: 'Saída',
        amount: 'Valor',
        description: 'Descrição',
        category: 'Categoria',
        date: 'Data',
        paymentMethod: 'Forma de Pagamento',
        notes: 'Observações',
        save: 'Salvar',
        cancel: 'Cancelar',
        selectCategory: 'Selecionar categoria',
        reference: 'Referência',
        cash: 'Dinheiro',
        pix: 'PIX',
        card: 'Cartão',
        bankSlip: 'Boleto',
        transfer: 'Transferência',
        paid: 'Pago',
        pending: 'Pendente',
      },
    };

    vi.mocked(useFinance).mockReturnValue(financeMock);
    vi.mocked(useTransactions).mockReturnValue({
      ...financeMock,
    } as any);
  });

  it('1. Lançamento Avulso (TransactionDialog): divide R$ 100,00 em 3 parcelas mensais a partir de hoje', async () => {
    render(
      <TransactionDialog
        open={true}
        onOpenChange={vi.fn()}
        defaultType="income"
      />,
    );

    const amountInput = document.getElementById('amount') as HTMLInputElement;
    expect(amountInput).toBeTruthy();
    fireEvent.change(amountInput, { target: { value: '10000' } });

    const catTrigger =
      screen.queryByRole('combobox', { name: /Categoria/i }) ||
      document.querySelector('button[aria-haspopup="dialog"]');
    expect(catTrigger).toBeTruthy();
    fireEvent.click(catTrigger!);
    fireEvent.click(await screen.findByText('1.01 - Venda de Produtos'));

    const installmentCheckbox = screen.getByLabelText(/Parcelar valor total/i);
    fireEvent.click(installmentCheckbox);

    const installmentTrigger = document.getElementById('installmentCount') as HTMLElement;
    expect(installmentTrigger).toBeTruthy();
    await selectRadixOption(installmentTrigger, '3x mensais');

    expect(screen.getByText(/3x de/i)).toBeInTheDocument();

    const saveBtn = screen.getByRole('button', { name: /Salvar Lançamento/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(mockAddTransaction).toHaveBeenCalledTimes(3);
    });

    const todayMonth = new Date().getMonth();
    const calls = mockAddTransaction.mock.calls.map((c) => c[0]);
    expect(calls[0].amount).toBe(33.33);
    expect(calls[1].amount).toBe(33.33);
    expect(calls[2].amount).toBe(33.34);
    expect(calls[0].description).toContain('(1/3)');
    expect(calls[1].description).toContain('(2/3)');
    expect(calls[2].description).toContain('(3/3)');
    expect(calls[0].date.getMonth()).toBe(todayMonth);
    expect(calls[1].date.getMonth()).toBe((todayMonth + 1) % 12);
    expect(calls[2].date.getMonth()).toBe((todayMonth + 2) % 12);
  });

  it('2. PDV Modo Loja (StorePos): Cartão em 3x gera 3 lançamentos mensais a partir da data de hoje', async () => {
    render(<StorePos />);

    const prodCard = await screen.findByText('Perfume Teste 100ml');
    fireEvent.click(prodCard);

    const cardBtn = screen.getByRole('button', { name: /Cartão/i });
    fireEvent.click(cardBtn);

    const comboboxes = screen.getAllByRole('combobox');
    const cardSelect = comboboxes.find((el) => el.textContent?.includes('1x (À vista / Débito)'));
    expect(cardSelect).toBeDefined();
    await selectRadixOption(cardSelect!, '3x mensais');

    expect(screen.getByText(/Lançamentos futuros:/i)).toBeInTheDocument();

    const todayIso = new Date().toISOString().split('T')[0];
    const dateInputs = document.querySelectorAll('input[type="date"]');
    expect(Array.from(dateInputs).some((i) => (i as HTMLInputElement).value === todayIso)).toBe(true);

    const checkoutBtn = screen.getByRole('button', { name: /Finalizar Venda/i });
    fireEvent.click(checkoutBtn);

    const confirmBtn = await screen.findByRole('button', { name: /Confirmar Venda/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(mockAddTransaction).toHaveBeenCalledTimes(3);
    });

    const todayMonth = new Date().getMonth();
    const calls = mockAddTransaction.mock.calls.map((c) => c[0]);
    expect(calls[0].paymentMethod).toBe('card');
    expect(calls[0].amount).toBe(33.33);
    expect(calls[1].amount).toBe(33.33);
    expect(calls[2].amount).toBe(33.34);
    expect(calls[0].date.getMonth()).toBe(todayMonth);
    expect(calls[1].date.getMonth()).toBe((todayMonth + 1) % 12);
    expect(calls[2].date.getMonth()).toBe((todayMonth + 2) % 12);
  });

  it('3. Pedidos de Venda (Orders): Cartão em 2x gera 2 lançamentos mensais a partir de hoje', async () => {
    render(<Orders />);

    await screen.findByText('Perfume Teste 100ml');
    const addBtn = screen.getByRole('button', { name: /Adicionar/i });
    fireEvent.click(addBtn);

    await waitFor(() => {
      expect(screen.getAllByRole('combobox').some((el) => el.textContent?.includes('Dinheiro'))).toBe(true);
    });
    const comboboxes = screen.getAllByRole('combobox');
    const paySelect = comboboxes.find((el) => el.textContent?.includes('Dinheiro'));
    expect(paySelect).toBeDefined();
    await selectRadixOption(paySelect!, 'Cartão');

    const updatedComboboxes = screen.getAllByRole('combobox');
    const parcelSelect = updatedComboboxes.find((el) => el.textContent?.includes('1x (À vista)'));
    expect(parcelSelect).toBeDefined();
    await selectRadixOption(parcelSelect!, '2x mensais');

    const finishBtn = screen.getByRole('button', { name: /Finalizar Pedido/i });
    fireEvent.click(finishBtn);

    await waitFor(() => {
      expect(mockAddTransaction).toHaveBeenCalledTimes(2);
    });

    const todayMonth = new Date().getMonth();
    const calls = mockAddTransaction.mock.calls.map((c) => c[0]);
    expect(calls[0].amount).toBe(50);
    expect(calls[1].amount).toBe(50);
    expect(calls[0].date.getMonth()).toBe(todayMonth);
    expect(calls[1].date.getMonth()).toBe((todayMonth + 1) % 12);
  });

  it('4. Ordem de Serviço (ServiceOrderDialog): Cartão em 2x gera 2 lançamentos mensais ao concluir OS', async () => {
    render(
      <ServiceOrderDialog
        open={true}
        onOpenChange={vi.fn()}
        onSaved={vi.fn()}
      />,
    );

    const titleInput = screen.getByPlaceholderText(/Troca de tela|Revisão|Consultoria/i);
    fireEvent.change(titleInput, { target: { value: 'Manutenção Completa' } });

    const statusSelect = screen
      .getAllByRole('combobox')
      .find((el) => el.textContent?.includes('Orçamento'));
    expect(statusSelect).toBeDefined();
    await selectRadixOption(statusSelect!, /Concluído/i);

    // Aba Serviços
    const servTab = screen.getByRole('tab', { name: /2\. Serviços/i });
    fireEvent.mouseDown(servTab);
    fireEvent.click(servTab);
    const addServiceBtn = await screen.findByRole('button', { name: /Adicionar Serviço/i });
    fireEvent.click(addServiceBtn);

    const serviceNameInputs = screen.getAllByPlaceholderText(/Nome do serviço/i);
    fireEvent.change(serviceNameInputs[0], { target: { value: 'Mão de Obra' } });

    const moneyInputs = document.querySelectorAll('input[inputmode="numeric"]');
    if (moneyInputs.length > 0) {
      fireEvent.change(moneyInputs[0], { target: { value: '20000' } });
    }

    // Aba Totais & Pagamento
    const payTab = screen.getByRole('tab', { name: /4\. Totais/i });
    fireEvent.mouseDown(payTab);
    fireEvent.click(payTab);
    const comboboxes = screen.getAllByRole('combobox');
    const paySelect = comboboxes.find((el) => el.textContent?.includes('Dinheiro'));
    expect(paySelect).toBeDefined();
    await selectRadixOption(paySelect!, 'Cartão');

    const updatedComboboxes = screen.getAllByRole('combobox');
    const parcelSelect = updatedComboboxes.find((el) => el.textContent?.includes('1x (À vista)'));
    expect(parcelSelect).toBeDefined();
    await selectRadixOption(parcelSelect!, '2x mensais');

    const concludeBtn = screen.getByRole('button', { name: /Salvar Ordem de Serviço/i });
    fireEvent.click(concludeBtn);

    await waitFor(() => {
      expect(mockAddTransaction).toHaveBeenCalledTimes(2);
    });

    const todayMonth = new Date().getMonth();
    const calls = mockAddTransaction.mock.calls.map((c) => c[0]);
    expect(calls[0].description).toContain('(1/2)');
    expect(calls[1].description).toContain('(2/2)');
    expect(calls[0].date.getMonth()).toBe(todayMonth);
    expect(calls[1].date.getMonth()).toBe((todayMonth + 1) % 12);
  });

  it('5. Estoque / Venda Rápida (Inventory): Cartão em 3x gera 3 lançamentos mensais a partir de hoje', async () => {
    render(<Inventory />);

    await screen.findByText('Perfume Teste 100ml');
    const scannerBtn = screen.getByRole('button', { name: /Leitor de Código/i });
    fireEvent.click(scannerBtn);

    const skuInput = await screen.findByPlaceholderText(/Aponte o leitor físico USB/i);
    fireEvent.change(skuInput, { target: { value: 'PERF-001' } });
    fireEvent.submit(skuInput.closest('form')!);

    const finishCartBtn = await screen.findByRole('button', { name: /Finalizar Venda/i });
    fireEvent.click(finishCartBtn);

    await waitFor(() => {
      expect(screen.getByText(/Finalizar Venda e Baixa de Estoque/i)).toBeInTheDocument();
    });

    const comboboxes = screen.getAllByRole('combobox');
    const paySelect = comboboxes.find((el) => el.textContent?.includes('Dinheiro'));
    expect(paySelect).toBeDefined();
    await selectRadixOption(paySelect!, 'Cartão');

    const updatedComboboxes = screen.getAllByRole('combobox');
    const parcelSelect = updatedComboboxes.find((el) => el.textContent?.includes('1x (À vista)'));
    expect(parcelSelect).toBeDefined();
    await selectRadixOption(parcelSelect!, '3x mensais');

    const confirmBtn = screen.getByRole('button', { name: /Confirmar Venda e Dar Baixa/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(mockAddTransaction).toHaveBeenCalledTimes(3);
    });

    const todayMonth = new Date().getMonth();
    const calls = mockAddTransaction.mock.calls.map((c) => c[0]);
    expect(calls[0].amount).toBe(33.33);
    expect(calls[1].amount).toBe(33.33);
    expect(calls[2].amount).toBe(33.34);
    expect(calls[0].description).toContain('(1/3)');
    expect(calls[1].description).toContain('(2/3)');
    expect(calls[2].description).toContain('(3/3)');
    expect(calls[0].date.getMonth()).toBe(todayMonth);
    expect(calls[1].date.getMonth()).toBe((todayMonth + 1) % 12);
    expect(calls[2].date.getMonth()).toBe((todayMonth + 2) % 12);
  });
});
