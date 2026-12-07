// Authentication Page - Login & Password Recovery (Node.js Backend)
import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth, getStoredAuthSession } from '@/hooks/useAuth';
import { api } from '@/services/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from '@/hooks/use-toast';
import { Mail, Lock, Loader2 } from 'lucide-react';
import { z } from 'zod';

const emailSchema = z.string().email('Email inválido').max(255);
const passwordSchema = z.string().min(6, 'Senha deve ter no mínimo 6 caracteres').max(72);

const Auth: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { signIn, updatePassword } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);

  type AuthView = 'login' | 'forgot-password' | 'reset-password';
  const [view, setView] = useState<AuthView>('login');

  const recoveryToken =
    searchParams.get('token') ||
    new URLSearchParams(window.location.hash.replace(/^#/, '')).get('token');

  useEffect(() => {
    const isRecovery =
      window.location.hash.includes('type=recovery') ||
      searchParams.get('type') === 'recovery' ||
      Boolean(recoveryToken);

    const existingSession = getStoredAuthSession();
    if (existingSession && !isRecovery) {
      navigate('/app', { replace: true });
      return;
    }

    if (isRecovery) {
      setView('reset-password');
    }

    setCheckingAuth(false);
  }, [navigate, recoveryToken, searchParams]);

  const validateInputs = (): boolean => {
    try {
      emailSchema.parse(email);
      passwordSchema.parse(password);
      return true;
    } catch (error) {
      if (error instanceof z.ZodError) {
        toast({
          title: 'Erro de validação',
          description: error.errors[0].message,
          variant: 'destructive',
        });
      }
      return false;
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateInputs()) return;

    setLoading(true);
    const { data, error } = await signIn(email.trim(), password);
    setLoading(false);

    if (error) {
      let message = error.message || 'Erro ao fazer login';
      if (message.includes('Invalid login credentials')) {
        message = 'Email ou senha incorretos';
      }
      toast({
        title: 'Erro',
        description: message,
        variant: 'destructive',
      });
      return;
    }

    if (data?.session) {
      toast({
        title: 'Login realizado com sucesso',
        description: 'Redirecionando...',
      });
      navigate('/app', { replace: true });
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      toast({
        title: 'Campo obrigatório',
        description: 'Por favor, informe seu email.',
        variant: 'destructive',
      });
      return;
    }

    setLoading(true);
    try {
      await api.post(
        '/password/forgot',
        {
          email: email.trim(),
          redirectTo: `${window.location.origin}/auth`,
        },
        { skipTenantHeader: true },
      );

      toast({
        title: 'Sucesso',
        description: 'O link de recuperação foi enviado para o seu email.',
      });
      setView('login');
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Erro ao enviar email de recuperação';
      toast({
        title: 'Erro',
        description: message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast({
        title: 'Erro',
        description: 'As senhas não coincidem.',
        variant: 'destructive',
      });
      return;
    }
    if (newPassword.length < 6) {
      toast({
        title: 'Erro',
        description: 'A senha deve ter no mínimo 6 caracteres.',
        variant: 'destructive',
      });
      return;
    }

    setLoading(true);
    try {
      if (recoveryToken) {
        await api.post(
          '/password/reset',
          { token: recoveryToken, password: newPassword },
          { skipTenantHeader: true },
        );
        toast({
          title: 'Sucesso',
          description: 'Sua senha foi alterada com sucesso! Faça login para continuar.',
        });
        setView('login');
        navigate('/auth', { replace: true });
      } else {
        const { error } = await updatePassword(newPassword);
        if (error) throw error;
        toast({
          title: 'Sucesso',
          description: 'Sua senha foi alterada com sucesso! Redirecionando...',
        });
        setTimeout(() => {
          navigate('/app', { replace: true });
        }, 1500);
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Erro ao redefinir a senha';
      toast({
        title: 'Erro',
        description: message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      {view === 'login' && (
        <Card className="w-full max-w-md shadow-xl border-border/80">
          <CardHeader className="text-center pb-2">
            <div className="flex justify-center mb-4 cursor-pointer" onClick={() => navigate('/')}>
              <div className="flex h-20 w-auto items-center justify-center overflow-hidden">
                <img src="/logo.png" alt="Previna Logo" className="h-full w-auto object-contain hover:scale-105 transition-transform" />
              </div>
            </div>
            <CardTitle className="text-2xl font-bold">Acesse sua Conta</CardTitle>
            <CardDescription>
              Informe seus dados para acessar a plataforma Previna.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="login-email">Email</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="login-email"
                    type="email"
                    placeholder="seu@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-10 h-11"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <Label htmlFor="login-password">Senha</Label>
                  <button
                    type="button"
                    onClick={() => setView('forgot-password')}
                    className="text-xs text-primary hover:underline font-semibold"
                  >
                    Esqueceu sua senha?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="login-password"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-10 h-11"
                    required
                  />
                </div>
              </div>

              <Button type="submit" className="w-full h-11 font-semibold" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Entrando...
                  </>
                ) : (
                  'Entrar'
                )}
              </Button>

              <div className="text-center pt-2 text-sm text-muted-foreground">
                Ainda não tem uma conta?{' '}
                <button
                  type="button"
                  onClick={() => navigate('/onboarding')}
                  className="text-primary hover:underline font-semibold"
                >
                  Cadastre-se grátis
                </button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {view === 'forgot-password' && (
        <Card className="w-full max-w-md shadow-xl border-border/80">
          <CardHeader className="text-center pb-2">
            <div className="flex justify-center mb-4 cursor-pointer" onClick={() => setView('login')}>
              <div className="flex h-20 w-auto items-center justify-center overflow-hidden">
                <img src="/logo.png" alt="Previna Logo" className="h-full w-auto object-contain hover:scale-105 transition-transform" />
              </div>
            </div>
            <CardTitle className="text-2xl font-bold">Recuperar Acesso</CardTitle>
            <CardDescription>
              Digite seu e-mail de login para receber o link de redefinição de senha.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="forgot-email">Email</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="forgot-email"
                    type="email"
                    placeholder="seu@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-10 h-11"
                    required
                  />
                </div>
              </div>

              <Button type="submit" className="w-full h-11 font-semibold" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Enviando link...
                  </>
                ) : (
                  'Enviar link de redefinição'
                )}
              </Button>

              <div className="text-center pt-2 text-sm">
                <button
                  type="button"
                  onClick={() => setView('login')}
                  className="text-primary hover:underline font-semibold"
                >
                  Voltar para o Login
                </button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {view === 'reset-password' && (
        <Card className="w-full max-w-md shadow-xl border-border/80">
          <CardHeader className="text-center pb-2">
            <div className="flex justify-center mb-4">
              <div className="flex h-20 w-auto items-center justify-center overflow-hidden">
                <img src="/logo.png" alt="Previna Logo" className="h-full w-auto object-contain" />
              </div>
            </div>
            <CardTitle className="text-2xl font-bold">Criar Nova Senha</CardTitle>
            <CardDescription>
              Defina uma nova senha segura para acessar a plataforma.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="new-pwd">Nova Senha</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="new-pwd"
                    type="password"
                    placeholder="Mínimo de 6 caracteres"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="pl-10 h-11"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirm-pwd">Confirmar Nova Senha</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="confirm-pwd"
                    type="password"
                    placeholder="Confirme a nova senha"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="pl-10 h-11"
                    required
                  />
                </div>
              </div>

              <Button type="submit" className="w-full h-11 font-semibold" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Salvando...
                  </>
                ) : (
                  'Salvar nova senha'
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default Auth;
