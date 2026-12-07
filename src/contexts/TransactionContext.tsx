import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { api } from '@/services/api';
import { useAuth } from '@/hooks/useAuth';
import {
  Category,
  Transaction,
  Collaborator,
  TransactionType,
  PaymentMethod,
  TransactionStatus,
  Customer,
  CustomPaymentMethod,
  Supplier,
  Order,
} from '@/types/finance';
import { toast } from '@/hooks/use-toast';

interface TransactionContextType {
  categories: Category[];
  transactions: Transaction[];
  collaborators: Collaborator[];
  customers: Customer[];
  suppliers: Supplier[];
  orders: Order[];
  customPaymentMethods: CustomPaymentMethod[];
  loadCategories: (clientId: string) => Promise<void>;
  loadTransactions: (clientId: string) => Promise<void>;
  loadCollaborators: (clientId: string) => Promise<void>;
  loadCustomers: (clientId: string) => Promise<void>;
  loadSuppliers: (clientId: string) => Promise<void>;
  loadOrders: (clientId: string) => Promise<void>;
  loadCustomPaymentMethods: (clientId: string) => Promise<void>;
  addTransaction: (
    transaction: Omit<Transaction, 'id' | 'createdAt'>,
    recurrence?: { count?: number; until?: Date },
  ) => Promise<any>;
  updateTransaction: (
    id: string,
    transaction: Partial<Transaction> & { markLinkedOrderPaid?: boolean },
  ) => Promise<void>;
  deleteTransaction: (id: string, recurringOption?: 'single' | 'future' | 'all') => Promise<void>;
  addCategory: (category: Omit<Category, 'id' | 'createdAt'>) => Promise<Category | null>;
  updateCategory: (id: string, updates: Partial<Category>) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  addCollaborator: (
    clientId: string,
    name: string,
    maxCollaborators?: number,
  ) => Promise<Collaborator | null>;
  updateCollaborator: (id: string, name: string) => Promise<void>;
  deleteCollaborator: (id: string) => Promise<void>;
  addCustomPaymentMethod: (
    clientId: string,
    name: string,
    parentType: 'cash' | 'card' | 'pix' | 'boleto' | 'other',
  ) => Promise<CustomPaymentMethod | null>;
  deleteCustomPaymentMethod: (id: string) => Promise<void>;
}

export const TransactionContext = createContext<TransactionContextType | undefined>(undefined);

export const TransactionProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [activeClientId, setActiveClientId] = useState<string>('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [collaborators, setCollaborators] = useState<Collaborator[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customPaymentMethods, setCustomPaymentMethods] = useState<CustomPaymentMethod[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);

  const loadCustomPaymentMethods = useCallback(async (clientId: string) => {
    setActiveClientId(clientId);
    try {
      const res = await api.get<{ paymentMethods: any[] }>('/financial/payment-methods', {
        clientId,
      });
      if (res?.paymentMethods) {
        setCustomPaymentMethods(
          res.paymentMethods.map((c: any) => ({
            id: c.id,
            clientId: c.client_id,
            name: c.name,
            parentType: c.parent_type as any,
            createdAt: new Date(c.created_at),
          })),
        );
      }
    } catch (err) {
      console.error('Error loading payment methods:', err);
    }
  }, []);

  const addCustomPaymentMethod = useCallback(
    async (
      clientId: string,
      name: string,
      parentType: 'cash' | 'card' | 'pix' | 'boleto' | 'other',
    ) => {
      if (!name.trim()) return null;
      try {
        const res = await api.post<{ paymentMethod: any }>(
          '/financial/payment-methods',
          { name: name.trim(), parentType },
          { clientId },
        );
        const data = res?.paymentMethod;
        if (data) {
          const newMethod: CustomPaymentMethod = {
            id: data.id,
            clientId: data.client_id,
            name: data.name,
            parentType: data.parent_type as any,
            createdAt: new Date(data.created_at),
          };
          setCustomPaymentMethods(prev => [...prev, newMethod]);
          toast({ title: 'Forma de pagamento adicionada!' });
          return newMethod;
        }
        return null;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Erro desconhecido';
        toast({
          title: 'Erro ao adicionar forma de pagamento',
          description: msg,
          variant: 'destructive',
        });
        return null;
      }
    },
    [],
  );

  const deleteCustomPaymentMethod = useCallback(
    async (id: string) => {
      const target = customPaymentMethods.find(m => m.id === id);
      const clientId = target?.clientId || activeClientId;
      try {
        await api.delete(`/financial/payment-methods/${id}`, { clientId });
        setCustomPaymentMethods(prev => prev.filter(m => m.id !== id));
        toast({ title: 'Forma de pagamento excluída!' });
      } catch {
        toast({ title: 'Erro ao excluir forma de pagamento', variant: 'destructive' });
      }
    },
    [customPaymentMethods, activeClientId],
  );

  const loadCategories = useCallback(async (clientId: string) => {
    setActiveClientId(clientId);
    try {
      const res = await api.get<{ categories: any[] }>('/financial/categories', {
        clientId,
      });
      if (res?.categories) {
        setCategories(
          res.categories.map((c: any) => ({
            id: c.id,
            clientId: c.client_id,
            name: c.name,
            type: c.type as TransactionType,
            parentId: c.parent_id,
            code: c.code,
            order: c.sort_order,
            createdAt: new Date(c.created_at),
          })),
        );
      }
    } catch (err) {
      console.error('Error loading categories:', err);
    }
  }, []);

  const loadTransactions = useCallback(async (clientId: string) => {
    setActiveClientId(clientId);
    try {
      const res = await api.get<{ transactions: any[] }>('/financial/transactions', {
        clientId,
      });
      if (res?.transactions) {
        setTransactions(
          res.transactions.map((t: any) => {
            const rawNotes = t.notes || '';
            const attachmentMatch = rawNotes.match(/\[ANEXO:(.*?)\]/);
            const cleanNotes = attachmentMatch
              ? rawNotes.replace(/\[ANEXO:.*?\]/, '').trim()
              : rawNotes;
            const attachmentUrl = attachmentMatch ? attachmentMatch[1] : undefined;
            const dateOnly = String(t.date).split('T')[0];
            const comms = Array.isArray(t.transaction_commissions)
              ? t.transaction_commissions
              : [];

            return {
              id: t.id,
              clientId: t.client_id,
              categoryId: t.category_id,
              type: t.type as TransactionType,
              amount: Number(t.amount),
              description: t.description,
              date: new Date(`${dateOnly}T00:00:00`),
              reference: t.reference || undefined,
              notes: cleanNotes || undefined,
              paymentMethod: t.payment_method as PaymentMethod,
              status: (t.status || 'paid') as TransactionStatus,
              collaboratorId: comms[0]?.collaborator_id || undefined,
              commissionAmount: comms[0]?.commission_amount
                ? Number(comms[0].commission_amount)
                : undefined,
              commissions: comms.map((tc: any) => ({
                id: tc.id,
                transactionId: tc.transaction_id,
                collaboratorId: tc.collaborator_id,
                commissionAmount: Number(tc.commission_amount),
              })),
              customerId: t.customer_id || undefined,
              supplierId: t.supplier_id || undefined,
              orderId: t.order_id || undefined,
              recurringId: t.recurring_id || undefined,
              attachmentUrl,
              createdAt: new Date(t.created_at),
            };
          }),
        );
      }
    } catch (err) {
      console.error('Error loading transactions:', err);
    }
  }, []);

  const loadCollaborators = useCallback(async (clientId: string) => {
    setActiveClientId(clientId);
    try {
      const res = await api.get<{ collaborators: any[] }>('/financial/collaborators', {
        clientId,
      });
      if (res?.collaborators) {
        setCollaborators(
          res.collaborators.map((c: any) => ({
            id: c.id,
            clientId: c.client_id,
            name: c.name,
            createdAt: new Date(c.created_at),
          })),
        );
      }
    } catch (err) {
      console.error('Error loading collaborators:', err);
    }
  }, []);

  const loadCustomers = useCallback(async (clientId: string) => {
    setActiveClientId(clientId);
    try {
      const res = await api.get<{ customers: any[] }>('/financial/customers-summary', {
        clientId,
      });
      if (res?.customers) {
        setCustomers(
          res.customers.map((c: any) => ({
            id: c.id,
            clientId: c.client_id,
            name: c.name,
            phone: c.phone || undefined,
            email: c.email || undefined,
            document: c.document || undefined,
            notes: c.notes || undefined,
            creditLimit: c.credit_limit !== undefined && c.credit_limit !== null ? Number(c.credit_limit) : undefined,
            defaultDiscountPercent:
              c.default_discount_percent !== undefined && c.default_discount_percent !== null
                ? Number(c.default_discount_percent)
                : undefined,
            preferredPaymentMethod: c.preferred_payment_method || undefined,
            isActive: c.is_active,
            createdAt: new Date(c.created_at),
          })),
        );
      }
    } catch (err) {
      console.error('Error loading customers:', err);
    }
  }, []);

  const loadSuppliers = useCallback(async (clientId: string) => {
    setActiveClientId(clientId);
    try {
      const res = await api.get<{ suppliers: any[] }>('/financial/suppliers-summary', {
        clientId,
      });
      if (res?.suppliers) {
        setSuppliers(
          res.suppliers.map((s: any) => ({
            id: s.id,
            clientId: s.client_id,
            name: s.name,
            contactInfo: s.contact_info || undefined,
            createdAt: new Date(s.created_at),
          })),
        );
      }
    } catch (err) {
      console.error('Error loading suppliers:', err);
    }
  }, []);

  const loadOrders = useCallback(async (clientId: string) => {
    setActiveClientId(clientId);
    try {
      const res = await api.get<{ orders: any[] }>('/financial/orders-summary', {
        clientId,
      });
      if (res?.orders) {
        setOrders(
          res.orders.map((o: any) => ({
            id: o.id,
            clientId: o.client_id,
            orderNumber: o.order_number,
            customerId: o.customer_id || undefined,
            collaboratorId: o.collaborator_id || undefined,
            status: o.status as any,
            subtotalAmount: Number(o.subtotal_amount),
            discountAmount: Number(o.discount_amount),
            totalAmount: Number(o.total_amount),
            paymentMethod: o.payment_method,
            paymentStatus: o.payment_status as any,
            dueDate: o.due_date ? new Date(`${String(o.due_date).split('T')[0]}T00:00:00`) : undefined,
            notes: o.notes || undefined,
            transactionId: o.transaction_id || undefined,
            items: (o.items || []).map((item: any) => ({
              id: item.id,
              orderId: item.order_id,
              productId: item.product_id,
              quantity: Number(item.quantity),
              unitPrice: Number(item.unit_price),
              costPrice: Number(item.cost_price || 0),
              discountAmount: Number(item.discount_amount || 0),
              totalPrice: Number(item.total_price),
              sizeOrVariant: item.size_or_variant || undefined,
              color: item.color || undefined,
              productName: item.product_name,
              productSku: item.product_sku,
              createdAt: new Date(item.created_at),
            })),
            customer: o.customer
              ? {
                  id: o.customer.id,
                  clientId: o.client_id,
                  name: o.customer.name,
                  phone: o.customer.phone,
                  document: o.customer.document,
                  isActive: true,
                  createdAt: new Date(),
                  updatedAt: new Date(),
                }
              : undefined,
            collaborator: o.collaborator
              ? {
                  id: o.collaborator.id,
                  userId: '',
                  clientId: o.client_id,
                  name: o.collaborator.name,
                  createdAt: new Date(),
                  updatedAt: new Date(),
                }
              : undefined,
            createdAt: new Date(o.created_at),
            updatedAt: new Date(o.updated_at),
          })),
        );
      }
    } catch (err) {
      console.error('Error loading orders:', err);
    }
  }, []);

  const addTransaction = useCallback(
    async (
      transaction: Omit<Transaction, 'id' | 'createdAt'>,
      recurrence?: { count?: number; until?: Date },
    ) => {
      if (!user) return;
      const recurringId = recurrence ? crypto.randomUUID() : null;
      const serializedNotes = transaction.attachmentUrl
        ? (transaction.notes || '').replace(/\s*\[ANEXO:.*?\]\s*/g, ' ').trim()
          ? `${(transaction.notes || '').replace(/\s*\[ANEXO:.*?\]\s*/g, ' ').trim()} [ANEXO:${transaction.attachmentUrl}]`
          : `[ANEXO:${transaction.attachmentUrl}]`
        : transaction.notes || null;

      try {
        const res = await api.post<{ transaction: any }>(
          '/financial/transactions',
          {
            categoryId: transaction.categoryId,
            type: transaction.type,
            amount: transaction.amount,
            description: transaction.description,
            date: transaction.date.toISOString().split('T')[0],
            reference: transaction.reference || null,
            notes: serializedNotes,
            paymentMethod: transaction.paymentMethod || null,
            status: transaction.status || 'paid',
            customerId: transaction.customerId || null,
            supplierId: transaction.supplierId || null,
            orderId: transaction.orderId || null,
            recurringId,
            commissions: transaction.commissions?.map(c => ({
              collaboratorId: c.collaboratorId,
              commissionAmount: c.commissionAmount,
            })),
          },
          { clientId: transaction.clientId },
        );

        await loadTransactions(transaction.clientId);
        await loadOrders(transaction.clientId);
        toast({ title: 'Lançamento salvo' });
        return res?.transaction || null;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Erro desconhecido';
        toast({
          title: 'Erro ao salvar lançamento',
          description: msg,
          variant: 'destructive',
        });
        return null;
      }
    },
    [user, loadTransactions, loadOrders],
  );

  const updateTransaction = useCallback(
    async (
      id: string,
      updates: Partial<Transaction> & { markLinkedOrderPaid?: boolean },
    ) => {
      const existing = transactions.find(t => t.id === id);
      const clientId = updates.clientId || existing?.clientId || activeClientId;

      const payload: Record<string, unknown> = {};
      if (updates.type !== undefined) payload.type = updates.type;
      if (updates.categoryId !== undefined) payload.categoryId = updates.categoryId;
      if (updates.amount !== undefined) payload.amount = updates.amount;
      if (updates.description !== undefined) payload.description = updates.description;
      if (updates.date !== undefined) payload.date = updates.date.toISOString().split('T')[0];
      if (updates.reference !== undefined) payload.reference = updates.reference || null;
      if (updates.paymentMethod !== undefined) payload.paymentMethod = updates.paymentMethod || null;
      if (updates.notes !== undefined || updates.attachmentUrl !== undefined) {
        let cleanNotes = (updates.notes !== undefined ? updates.notes : '') || '';
        cleanNotes = cleanNotes.replace(/\s*\[ANEXO:.*?\]\s*/g, ' ').trim();
        const attachment = updates.attachmentUrl;
        if (attachment) {
          payload.notes = cleanNotes ? `${cleanNotes} [ANEXO:${attachment}]` : `[ANEXO:${attachment}]`;
        } else if (updates.attachmentUrl === '') {
          payload.notes = cleanNotes || null;
        } else {
          payload.notes = updates.notes || null;
        }
      }
      if (updates.status !== undefined) payload.status = updates.status;
      if (updates.customerId !== undefined) payload.customerId = updates.customerId || null;
      if (updates.supplierId !== undefined) payload.supplierId = updates.supplierId || null;
      if (updates.orderId !== undefined) payload.orderId = updates.orderId || null;
      if (updates.markLinkedOrderPaid !== undefined) {
        payload.markLinkedOrderPaid = updates.markLinkedOrderPaid;
      }
      if (updates.commissions !== undefined) {
        payload.commissions = updates.commissions.map(c => ({
          collaboratorId: c.collaboratorId,
          commissionAmount: c.commissionAmount,
        }));
      }

      try {
        const res = await api.put<{ transaction: any }>(
          `/financial/transactions/${id}`,
          payload,
          { clientId },
        );
        const resolvedClientId = res?.transaction?.client_id || clientId;
        if (resolvedClientId) {
          await loadTransactions(resolvedClientId);
          await loadOrders(resolvedClientId);
        }
        toast({ title: 'Lançamento atualizado' });
      } catch {
        toast({ title: 'Erro ao atualizar lançamento', variant: 'destructive' });
      }
    },
    [transactions, activeClientId, loadTransactions, loadOrders],
  );

  const deleteTransaction = useCallback(
    async (id: string, recurringOption: 'single' | 'future' | 'all' = 'single') => {
      const transactionToDelete = transactions.find(t => t.id === id);
      const clientId = transactionToDelete?.clientId || activeClientId;
      if (!clientId) return;

      try {
        const res = await api.delete<{
          deleted: boolean;
          cancelledOrderId?: string | null;
        }>(`/financial/transactions/${id}?recurringOption=${recurringOption}`, {
          clientId,
        });

        await loadTransactions(clientId);
        await loadOrders(clientId);
        toast({
          title:
            'Lançamento excluído' +
            (res?.cancelledOrderId ? ' e pedido cancelado' : ''),
        });
      } catch {
        toast({ title: 'Erro ao excluir lançamento', variant: 'destructive' });
      }
    },
    [transactions, activeClientId, loadTransactions, loadOrders],
  );

  const addCategory = useCallback(
    async (category: Omit<Category, 'id' | 'createdAt'>) => {
      if (!user) return null;
      try {
        const res = await api.post<{ category: any }>(
          '/financial/categories',
          {
            name: category.name,
            type: category.type,
            code: category.code,
            parentId: category.parentId || null,
            order: category.order,
          },
          { clientId: category.clientId },
        );
        const data = res?.category;
        if (data) {
          await loadCategories(category.clientId);
          return {
            id: data.id,
            clientId: data.client_id,
            name: data.name,
            type: data.type as TransactionType,
            parentId: data.parent_id,
            code: data.code,
            order: data.sort_order,
            createdAt: new Date(data.created_at),
          };
        }
      } catch (err) {
        console.error('Error creating category:', err);
      }
      return null;
    },
    [user, loadCategories],
  );

  const updateCategory = useCallback(
    async (id: string, updates: Partial<Category>) => {
      const target = categories.find(c => c.id === id);
      const clientId = updates.clientId || target?.clientId || activeClientId;
      try {
        const res = await api.put<{ category: any }>(
          `/financial/categories/${id}`,
          { name: updates.name, code: updates.code },
          { clientId },
        );
        const resolvedClientId = res?.category?.client_id || clientId;
        if (resolvedClientId) {
          await loadCategories(resolvedClientId);
        }
        toast({ title: 'Categoria atualizada' });
      } catch {
        toast({ title: 'Erro ao atualizar categoria', variant: 'destructive' });
      }
    },
    [categories, activeClientId, loadCategories],
  );

  const deleteCategory = useCallback(
    async (id: string) => {
      const cat = categories.find(c => c.id === id);
      const clientId = cat?.clientId || activeClientId;
      try {
        await api.delete(`/financial/categories/${id}`, { clientId });
        if (clientId) {
          await loadCategories(clientId);
        }
        toast({ title: 'Categoria excluída' });
      } catch {
        toast({
          title: 'Erro ao excluir',
          description: 'Verifique se existem lançamentos nesta categoria',
          variant: 'destructive',
        });
      }
    },
    [categories, activeClientId, loadCategories],
  );

  const addCollaborator = useCallback(
    async (clientId: string, name: string, maxCollaborators?: number) => {
      if (!user) return null;
      if (maxCollaborators !== undefined && collaborators.length >= maxCollaborators) {
        toast({ title: 'Limite atingido', variant: 'destructive' });
        return null;
      }
      try {
        const res = await api.post<{ collaborator: any }>(
          '/financial/collaborators',
          { name, maxCollaborators },
          { clientId },
        );
        const data = res?.collaborator;
        if (data) {
          await loadCollaborators(clientId);
          return {
            id: data.id,
            clientId: data.client_id,
            name: data.name,
            createdAt: new Date(data.created_at),
          };
        }
      } catch (err) {
        console.error('Error creating collaborator:', err);
      }
      return null;
    },
    [user, collaborators.length, loadCollaborators],
  );

  const updateCollaborator = useCallback(
    async (id: string, name: string) => {
      const colab = collaborators.find(c => c.id === id);
      const clientId = colab?.clientId || activeClientId;
      try {
        const res = await api.put<{ collaborator: any }>(
          `/financial/collaborators/${id}`,
          { name },
          { clientId },
        );
        const resolvedClientId = res?.collaborator?.client_id || clientId;
        if (resolvedClientId) {
          await loadCollaborators(resolvedClientId);
        }
        toast({ title: 'Colaborador atualizado' });
      } catch {
        toast({ title: 'Erro ao atualizar colaborador', variant: 'destructive' });
      }
    },
    [collaborators, activeClientId, loadCollaborators],
  );

  const deleteCollaborator = useCallback(
    async (id: string) => {
      const colab = collaborators.find(c => c.id === id);
      const clientId = colab?.clientId || activeClientId;
      try {
        await api.delete(`/financial/collaborators/${id}`, { clientId });
        if (clientId) {
          await loadCollaborators(clientId);
        }
        toast({ title: 'Colaborador excluído' });
      } catch {
        toast({ title: 'Erro ao excluir', variant: 'destructive' });
      }
    },
    [collaborators, activeClientId, loadCollaborators],
  );

  const value = React.useMemo(
    () => ({
      categories,
      transactions,
      collaborators,
      customers,
      customPaymentMethods,
      suppliers,
      orders,
      loadCategories,
      loadTransactions,
      loadCollaborators,
      loadCustomers,
      loadCustomPaymentMethods,
      loadSuppliers,
      loadOrders,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addCategory,
      updateCategory,
      deleteCategory,
      addCollaborator,
      updateCollaborator,
      deleteCollaborator,
      addCustomPaymentMethod,
      deleteCustomPaymentMethod,
    }),
    [
      categories,
      transactions,
      collaborators,
      customers,
      customPaymentMethods,
      suppliers,
      orders,
      loadCategories,
      loadTransactions,
      loadCollaborators,
      loadCustomers,
      loadCustomPaymentMethods,
      loadSuppliers,
      loadOrders,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addCategory,
      updateCategory,
      deleteCategory,
      addCollaborator,
      updateCollaborator,
      deleteCollaborator,
      addCustomPaymentMethod,
      deleteCustomPaymentMethod,
    ],
  );

  return <TransactionContext.Provider value={value}>{children}</TransactionContext.Provider>;
};

export const useTransactions = () => {
  const context = useContext(TransactionContext);
  if (!context) throw new Error('useTransactions must be used within a TransactionProvider');
  return context;
};
