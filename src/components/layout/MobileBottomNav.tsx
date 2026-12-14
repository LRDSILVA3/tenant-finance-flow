import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useFinance } from '@/contexts/FinanceContext';
import { cn } from '@/lib/utils';
import {
  AppView,
  getNavigationPillars,
  SEGMENT_META,
} from '@/config/navigationConfig';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { Menu } from 'lucide-react';

interface MobileBottomNavProps {
  currentView: AppView;
  onViewChange: (view: AppView) => void;
  pendingOnlineOrdersCount?: number;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  currentView,
  onViewChange,
  pendingOnlineOrdersCount = 0,
}) => {
  const { userProfile, businessSegment = 'full' } = useFinance();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const isAdminRoute = location.pathname === '/admin';
  const activeId: AppView = isAdminRoute ? 'admin' : currentView;

  const pillars = getNavigationPillars(businessSegment, {
    isAdmin: Boolean(userProfile?.isAdmin),
  });
  const allItems = pillars.flatMap(p => p.items);
  const segMeta = SEGMENT_META[businessSegment] || SEGMENT_META.full;

  const shortcuts = segMeta.mobileShortcuts
    .map(id => allItems.find(i => i.id === id))
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .slice(0, 4);

  const handleSelect = (view: AppView) => {
    setOpen(false);
    if (view === 'admin') {
      navigate('/admin');
      return;
    }
    if (location.pathname !== '/app') {
      navigate('/app');
    }
    onViewChange(view);
  };

  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-card/95 backdrop-blur-md border-t border-border px-1.5 py-1.5 flex items-center justify-around shadow-lg">
      {shortcuts.map(item => {
        const Icon = item.icon;
        const active = activeId === item.id;
        const showBadge = item.showPendingOrdersBadge && pendingOnlineOrdersCount > 0;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => handleSelect(item.id)}
            className={cn(
              'flex flex-col items-center justify-center py-1 px-2 rounded-lg min-w-[62px] relative transition-colors',
              active ? 'text-primary font-semibold' : 'text-muted-foreground',
            )}
          >
            <Icon className={cn('h-4 w-4 mb-0.5', active && 'text-primary')} />
            <span className="text-[10px] truncate max-w-[68px]">
              {item.label.split(' ')[0]}
            </span>
            {showBadge && (
              <span className="absolute top-0.5 right-2 h-4 min-w-4 px-1 rounded-full bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center">
                {pendingOnlineOrdersCount}
              </span>
            )}
          </button>
        );
      })}

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <button
            type="button"
            className="flex flex-col items-center justify-center py-1 px-2 rounded-lg min-w-[62px] text-muted-foreground"
          >
            <Menu className="h-4 w-4 mb-0.5" />
            <span className="text-[10px]">Menu</span>
          </button>
        </SheetTrigger>
        <SheetContent side="bottom" className="h-[80vh] rounded-t-2xl overflow-y-auto">
          <SheetHeader className="pb-3 border-b mb-4">
            <SheetTitle className="flex items-center justify-between pr-6 text-base">
              <span>Navegação</span>
              <Badge variant="outline" className={segMeta.badgeClass}>
                {segMeta.shortLabel}
              </Badge>
            </SheetTitle>
          </SheetHeader>

          <div className="space-y-5 pb-6">
            {pillars.map(pillar => (
              <div key={pillar.id}>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-2 px-1">
                  {pillar.label}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {pillar.items.map(item => {
                    const Icon = item.icon;
                    const active = activeId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelect(item.id)}
                        className={cn(
                          'flex items-center gap-2.5 p-3 rounded-xl border text-left transition-colors',
                          active
                            ? 'border-primary bg-primary/5 text-primary font-semibold'
                            : 'bg-card border-border/70',
                        )}
                      >
                        <Icon
                          className={cn(
                            'h-4 w-4 shrink-0',
                            active ? 'text-primary' : item.accentColor || 'text-muted-foreground',
                          )}
                        />
                        <span className="text-xs truncate flex-1">{item.label}</span>
                        {item.showPendingOrdersBadge && pendingOnlineOrdersCount > 0 && (
                          <Badge className="bg-rose-600 text-white text-[10px] h-4 px-1">
                            {pendingOnlineOrdersCount}
                          </Badge>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </nav>
  );
};
