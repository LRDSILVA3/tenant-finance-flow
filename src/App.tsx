
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { FinanceProvider } from "@/contexts/FinanceContext";
import { SubscriptionProvider } from "@/contexts/SubscriptionContext";
import { TransactionProvider } from "@/contexts/TransactionContext";
import Landing from "./pages/Landing";
import { SupportWidget } from "@/components/layout/SupportWidget";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Admin from "./pages/Admin";
import Onboarding from "./pages/Onboarding";
import NotFound from "./pages/NotFound";
import Terms from "./pages/Terms";
import Privacy from "./pages/Privacy";
import Cancellation from "./pages/Cancellation";
import Scan from "./pages/Scan";
import PublicStore from "./pages/PublicStore";
import PublicOrderTracking from "./pages/PublicOrderTracking";
import { isCustomStoreDomain } from "@/utils/customDomain";
import { ThemeProvider } from "next-themes";

// Create a client
const queryClient = new QueryClient();

const PublicAwareSupportWidget = () => {
  const { pathname } = useLocation();
  if (
    pathname.startsWith('/loja') ||
    pathname.startsWith('/pedido') ||
    pathname.startsWith('/scan')
  ) {
    return null;
  }
  return <SupportWidget />;
};

const App = () => {
  const customDomain =
    typeof window !== 'undefined' && isCustomStoreDomain(window.location.hostname)
      ? window.location.hostname
      : null;

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <SubscriptionProvider>
            <TransactionProvider>
              <FinanceProvider>
                <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                  {customDomain ? (
                    <Routes>
                      <Route path="/" element={<PublicStore customDomain={customDomain} />} />
                      <Route
                        path="/pedido/:trackingToken"
                        element={<PublicOrderTracking customDomain={customDomain} />}
                      />
                      <Route
                        path="/loja/:slug/pedido/:trackingToken"
                        element={<PublicOrderTracking customDomain={customDomain} />}
                      />
                      <Route path="*" element={<PublicStore customDomain={customDomain} />} />
                    </Routes>
                  ) : (
                    <>
                      <Routes>
                        <Route path="/" element={<Landing />} />
                        <Route path="/app" element={<Index />} />
                        <Route path="/auth" element={<Auth />} />
                        <Route path="/admin" element={<Admin />} />
                        <Route path="/onboarding" element={<Onboarding />} />
                        <Route path="/termos" element={<Terms />} />
                        <Route path="/privacidade" element={<Privacy />} />
                        <Route path="/cancelamento" element={<Cancellation />} />
                        <Route path="/scan" element={<Scan />} />
                        <Route path="/loja/:slug" element={<PublicStore />} />
                        <Route
                          path="/loja/:slug/pedido/:trackingToken"
                          element={<PublicOrderTracking />}
                        />
                        <Route path="*" element={<NotFound />} />
                      </Routes>
                      <PublicAwareSupportWidget />
                    </>
                  )}
                </BrowserRouter>
              </FinanceProvider>
            </TransactionProvider>
          </SubscriptionProvider>
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
};


export default App;
