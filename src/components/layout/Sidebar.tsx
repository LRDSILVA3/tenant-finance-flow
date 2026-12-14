import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useFinance } from '@/contexts/FinanceContext';
import { cn } from '@/lib/utils';
import {
  AppView,
  getNavigationPillars,
  SEGMENT_META,
} from '@/config/navigationConfig';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  SlidersHorizontal,
} from 'lucide-react';

interface SidebarProps {
  currentView: AppView;
  onViewChange: (view: AppView) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onOpenCommandPalette: () => void;
  pendingOnlineOrdersCount?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  onViewChange,
  collapsed,
  onToggleCollapse,
  onOpenCommandPalette,
  pendingOnlineOrdersCount = 0,
}) => {
  const {
    userProfile,
    unreadNotificationsCount,
    businessSegment = 'full',
  } = useFinance();
  const navigate = useNavigate();
  const location = useLocation();

  const isAdminRoute = location.pathname === '/admin';
  const activeId: AppView = isAdminRoute ? 'admin' : currentView;
  const pillars = getNavigationPillars(businessSegment, {
    isAdmin: Boolean(userProfile?.isAdmin),
  });
  const segMeta = SEGMENT_META[businessSegment] || SEGMENT_META.full;

  const handleSelect = (view: AppView) => {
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
    <aside
      className={cn(
        'hidden md:flex flex-col shrink-0 border-r border-border bg-card/70 backdrop-blur-sm transition-all duration-200 select-none',
        collapsed ? 'w-[68px]' : 'w-[252px]',
      )}
    >
      {/* Quick Search (Ctrl+K) + Collapse toggle */}
      <div
        className={cn(
          'p-3 border-b border-border/60 flex items-center gap-2',
          collapsed ? 'justify-center' : 'justify-between',
        )}
      >
        {!collapsed && (
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="flex-1 flex items-center justify-between gap-2 h-9 px-3 rounded-lg border border-border/80 bg-background/80 text-xs text-muted-foreground hover:text-foreground hover:border-primary/40 transition-colors"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Ir para...</span>
            </span>
            <kbd className="hidden lg:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono bg-muted rounded border border-border">
              Ctrl K
            </kbd>
          </button>
        )}

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onToggleCollapse}
              className="h-9 w-9 shrink-0 text-muted-foreground hover:text-foreground"
              aria-label={collapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right">
            {collapsed ? 'Expandir menu' : 'Recolher menu'}
          </TooltipContent>
        </Tooltip>
      </div>

      {/* Pillars List */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5 scrollbar-thin">
        {pillars.map(pillar => (
          <div key={pillar.id} className="space-y-1">
            {!collapsed && (
              <p className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/80 mb-1.5">
                {pillar.label}
              </p>
            )}
            {pillar.items.map(item => {
              const Icon = item.icon;
              const isActive = activeId === item.id;
              const showOrdersCount =
                item.showPendingOrdersBadge && pendingOnlineOrdersCount > 0;
              const showNotifCount =
                item.id === 'notifications' && unreadNotificationsCount > 0;

              const buttonEl = (
                <button
                  key={item.id}
                  type="button"
                  data-tour={item.tourId}
                  onClick={() => handleSelect(item.id)}
                  className={cn(
                    'w-full flex items-center gap-2.5 rounded-lg text-sm font-medium transition-all relative',
                    collapsed ? 'justify-center h-10 px-0' : 'px-2.5 py-2',
                    isActive
                      ? 'bg-primary/10 text-primary font-semibold shadow-[inset_3px_0_0_0_hsl(var(--primary))]'
                      : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground',
                  )}
                >
                  <Icon
                    className={cn(
                      'h-4 w-4 shrink-0',
                      isActive ? 'text-primary' : item.accentColor || 'text-muted-foreground',
                    )}
                  />
                  {!collapsed && (
                    <>
                      <span className="truncate flex-1 text-left text-[13px]">
                        {item.label}
                      </span>
                      {showOrdersCount && (
                        <Badge className="bg-rose-600 hover:bg-rose-600 text-white text-[10px] h-5 min-w-5 px-1.5 justify-center animate-pulse">
                          {pendingOnlineOrdersCount}
                        </Badge>
                      )}
                      {showNotifCount && (
                        <Badge variant="destructive" className="text-[10px] h-5 min-w-5 px-1.5 justify-center">
                          {unreadNotificationsCount}
                        </Badge>
                      )}
                      {!showOrdersCount && !showNotifCount && item.badgeText && (
                        <span
                          className={cn(
                            'text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-md',
                            item.badgeVariant === 'rose' &&
                              'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
                            item.badgeVariant === 'emerald' &&
                              'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
                          )}
                        >
                          {item.badgeText}
                        </span>
                      )}
                    </>
                  )}
                  {collapsed && (showOrdersCount || showNotifCount) && (
                    <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-rose-600" />
                  )}
                </button>
              );

              if (collapsed) {
                return (
                  <Tooltip key={item.id}>
                    <TooltipTrigger asChild>{buttonEl}</TooltipTrigger>
                    <TooltipContent side="right" className="flex items-center gap-2">
                      <span>{item.label}</span>
                      {showOrdersCount && (
                        <Badge className="bg-rose-600 text-white text-[10px] h-4 px-1">
                          {pendingOnlineOrdersCount} novos
                        </Badge>
                      )}
                    </TooltipContent>
                  </Tooltip>
                );
              }

              return buttonEl;
            })}
          </div>
        ))}
      </nav>

      {/* Active Business Segment Footer */}
      <div className="p-2.5 border-t border-border/60">
        {collapsed ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="w-full h-9"
                onClick={() => handleSelect('settings')}
              >
                <SlidersHorizontal className="h-4 w-4 text-muted-foreground" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">
              Perfil: {segMeta.shortLabel} (clique para alterar)
            </TooltipContent>
          </Tooltip>
        ) : (
          <button
            type="button"
            onClick={() => handleSelect('settings')}
            className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-border/60 bg-background/60 hover:bg-muted/60 transition-colors text-left"
          >
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                Perfil do Negócio
              </p>
              <p className="text-xs font-semibold truncate">{segMeta.shortLabel}</p>
            </div>
            <SlidersHorizontal className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          </button>
        )}
      </div>
    </aside>
  );
};
