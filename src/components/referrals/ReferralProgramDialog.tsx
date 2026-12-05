import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useFinance } from '@/contexts/FinanceContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Gift,
  Copy,
  Check,
  MessageCircle,
  Users,
  Clock,
  CheckCircle2,
  Sparkles,
  Loader2,
  Share2,
} from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  ReferralRecord,
  TRIAL_DAYS_WITH_REFERRAL,
  buildReferralLink,
  buildWhatsAppReferralShareUrl,
  generateReferralCode,
} from '@/utils/referralUtils';

interface ReferralProgramDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const statusMap: Record<
  ReferralRecord['status'],
  { label: string; className: string }
> = {
  trialing: {
    label: 'Em Teste Grátis',
    className:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
  },
  active: {
    label: 'Assinatura Ativa',
    className:
      'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800',
  },
  rewarded: {
    label: 'Mês Grátis Aplicado 🎁',
    className:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
  },
  churned: {
    label: 'Cancelado',
    className:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800',
  },
};

export const ReferralProgramDialog: React.FC<ReferralProgramDialogProps> = ({
  open,
  onOpenChange,
}) => {
  const { currentClient, currentPlan } = useFinance();
  const [referralCode, setReferralCode] = useState<string>(currentClient?.referralCode || '');
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const ensureAndLoadReferrals = useCallback(async () => {
    if (!currentClient?.id) return;
    setLoading(true);
    try {
      let activeCode = currentClient.referralCode || '';

      if (!activeCode) {
        // Busca no banco ou gera e persiste caso cliente legado não tenha código
        const clientsTable = supabase.from('clients') as unknown as {
          select: (cols: string) => {
            eq: (col: string, val: string) => {
              maybeSingle: () => Promise<{ data: { referral_code?: string } | null }>;
            };
          };
          update: (patch: { referral_code: string }) => {
            eq: (col: string, val: string) => Promise<{ error: unknown }>;
          };
        };
        const { data: clientRow } = await clientsTable
          .select('referral_code')
          .eq('id', currentClient.id)
          .maybeSingle();

        if (clientRow?.referral_code) {
          activeCode = clientRow.referral_code;
        } else {
          const generated = generateReferralCode(currentClient.name);
          const { error: updateErr } = await clientsTable
            .update({ referral_code: generated })
            .eq('id', currentClient.id);
          if (!updateErr) {
            activeCode = generated;
          }
        }
      }

      setReferralCode(activeCode);

      interface ReferralDbRow {
        id: string;
        referrer_client_id: string;
        referred_client_id?: string | null;
        referral_code: string;
        referred_email?: string | null;
        referred_company_name?: string | null;
        status: ReferralRecord['status'];
        reward_months_awarded?: number | null;
        created_at: string;
        converted_at?: string | null;
        rewarded_at?: string | null;
      }

      const referralsTable = supabase.from('referrals' as never) as unknown as {
        select: (cols: string) => {
          eq: (col: string, val: string) => {
            order: (col: string, opts: { ascending: boolean }) => Promise<{ data: ReferralDbRow[] | null; error: unknown }>;
          };
        };
      };

      const { data: rows, error } = await referralsTable
        .select('*')
        .eq('referrer_client_id', currentClient.id)
        .order('created_at', { ascending: false });

      if (!error && Array.isArray(rows)) {
        setReferrals(
          rows.map((r) => ({
            id: r.id,
            referrerClientId: r.referrer_client_id,
            referredClientId: r.referred_client_id,
            referralCode: r.referral_code,
            referredEmail: r.referred_email,
            referredCompanyName: r.referred_company_name,
            status: r.status,
            rewardMonthsAwarded: Number(r.reward_months_awarded || 0),
            createdAt: new Date(r.created_at),
            convertedAt: r.converted_at ? new Date(r.converted_at) : null,
            rewardedAt: r.rewarded_at ? new Date(r.rewarded_at) : null,
          }))
        );
      }
    } catch (err) {
      console.error('Erro ao carregar indicações:', err);
    } finally {
      setLoading(false);
    }
  }, [currentClient?.id, currentClient?.name, currentClient?.referralCode]);

  useEffect(() => {
    if (open) {
      ensureAndLoadReferrals();
    }
  }, [open, ensureAndLoadReferrals]);

  const referralLink = useMemo(
    () => (referralCode ? buildReferralLink(referralCode) : ''),
    [referralCode]
  );

  const metrics = useMemo(() => {
    const total = referrals.length;
    const trialing = referrals.filter((r) => r.status === 'trialing').length;
    const converted = referrals.filter(
      (r) => r.status === 'active' || r.status === 'rewarded'
    ).length;
    const freeMonths = referrals.reduce(
      (acc, r) => acc + (r.rewardMonthsAwarded || (r.status === 'rewarded' ? 1 : 0)),
      0
    );
    const estimatedSavings = freeMonths * (currentPlan?.price || 0);
    return { total, trialing, converted, freeMonths, estimatedSavings };
  }, [referrals, currentPlan?.price]);

  const handleCopyLink = async () => {
    if (!referralLink) return;
    try {
      await navigator.clipboard.writeText(referralLink);
      setCopied(true);
      toast({
        title: 'Link copiado!',
        description: 'Compartilhe com amigos empresários para ganhar meses grátis.',
      });
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast({
        title: 'Não foi possível copiar automaticamente',
        description: 'Selecione o link no campo e copie manualmente.',
        variant: 'destructive',
      });
    }
  };

  const handleShareWhatsApp = () => {
    if (!referralCode) return;
    const url = buildWhatsAppReferralShareUrl(referralCode);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] flex flex-col p-0 overflow-hidden sm:max-w-3xl">
        <DialogHeader className="p-6 pb-4 border-b bg-gradient-to-r from-primary/5 via-emerald-500/5 to-transparent">
          <DialogTitle className="flex items-center gap-2 text-xl">
            <Gift className="h-5 w-5 text-primary" />
            Indique e Ganhe Meses Grátis
          </DialogTitle>
          <DialogDescription>
            Para cada amigo empresário que assinar o Previna pelo seu link, você ganha{' '}
            <strong className="text-foreground">1 mês grátis</strong> na sua mensalidade e seu amigo ganha{' '}
            <strong className="text-foreground">{TRIAL_DAYS_WITH_REFERRAL} dias de teste gratuito</strong>!
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-thin">
          {/* Card de Compartilhamento */}
          <Card className="border-primary/20 bg-primary/5">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-semibold uppercase tracking-wide text-primary flex items-center gap-1.5">
                  <Share2 className="h-3.5 w-3.5" />
                  Seu Link Exclusivo de Indicação
                </span>
                {referralCode && (
                  <Badge variant="outline" className="font-mono text-xs bg-background">
                    Código: {referralCode}
                  </Badge>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  readOnly
                  value={referralLink || 'Gerando seu link...'}
                  className="font-mono text-xs bg-background"
                  onClick={(e) => (e.target as HTMLInputElement).select()}
                />
                <div className="flex gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleCopyLink}
                    disabled={!referralLink}
                    className="gap-1.5"
                  >
                    {copied ? (
                      <>
                        <Check className="h-4 w-4 text-emerald-600" />
                        Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        Copiar Link
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    onClick={handleShareWhatsApp}
                    disabled={!referralCode}
                    className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Enviar no WhatsApp
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Cards de Métricas */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                  <span>Convidados</span>
                  <Users className="h-4 w-4 text-primary" />
                </div>
                <div className="text-2xl font-bold font-mono">{metrics.total}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                  <span>Em Teste (22d)</span>
                  <Clock className="h-4 w-4 text-amber-500" />
                </div>
                <div className="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400">
                  {metrics.trialing}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                  <span>Assinaturas</span>
                  <CheckCircle2 className="h-4 w-4 text-blue-500" />
                </div>
                <div className="text-2xl font-bold font-mono text-blue-600 dark:text-blue-400">
                  {metrics.converted}
                </div>
              </CardContent>
            </Card>
            <Card className="border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20">
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-300 mb-1">
                  <span>Meses Grátis</span>
                  <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                </div>
                <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
                  {metrics.freeMonths}
                </div>
                {metrics.estimatedSavings > 0 && (
                  <p className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80 mt-0.5">
                    ~R$ {metrics.estimatedSavings.toFixed(2)} economizados
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Lista de Indicações */}
          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-foreground">
              Histórico de Indicações
            </h4>
            {loading ? (
              <div className="flex items-center justify-center py-8 text-muted-foreground gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="text-sm">Carregando indicações...</span>
              </div>
            ) : referrals.length === 0 ? (
              <div className="rounded-lg border border-dashed p-8 text-center text-muted-foreground space-y-2">
                <Gift className="h-8 w-8 mx-auto text-muted-foreground/50" />
                <p className="text-sm font-medium text-foreground">
                  Você ainda não possui indicações registradas
                </p>
                <p className="text-xs max-w-md mx-auto">
                  Envie seu link exclusivo para amigos donos de negócios. Assim que eles se cadastrarem, aparecerão aqui!
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto scrollbar-thin rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Empresa Amiga</TableHead>
                      <TableHead>Data do Cadastro</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Recompensa</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {referrals.map((ref) => {
                      const st = statusMap[ref.status] || statusMap.trialing;
                      return (
                        <TableRow key={ref.id}>
                          <TableCell className="font-medium">
                            {ref.referredCompanyName || ref.referredEmail || 'Empresa Convidada'}
                          </TableCell>
                          <TableCell className="text-muted-foreground text-xs">
                            {format(ref.createdAt, 'dd/MM/yyyy', { locale: ptBR })}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className={st.className}>
                              {st.label}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs">
                            {ref.rewardMonthsAwarded > 0 ? (
                              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                +{ref.rewardMonthsAwarded} mês grátis
                              </span>
                            ) : (
                              <span className="text-muted-foreground">Aguardando 1ª fatura</span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
