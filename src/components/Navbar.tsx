import React, { useState, useEffect, useRef } from "react";
import {
  BriefcaseBusiness,
  Search,
  ArrowLeftRight,
  Bell,
  Menu,
  X,
  UserRound,
  Briefcase,
  ShoppingBag,
  Users,
  Building2,
  LogOut,
  PlusCircle,
  Bookmark,
  FileText,
  Settings,
  Store,
  Download,
  ShieldCheck,
  Smartphone,
  Home,
  Award,
  ExternalLink,
  Sparkles,
} from "lucide-react";
import { UserProfile } from "../lib/types";
import { StoreService } from "../lib/store";
import { isInsideAPKApp, APK_DOWNLOAD_URL } from "../lib/apkUtils";
import { PWAInstallButton } from "./PWAInstallButton";
import { ProfileAvatar } from "./ProfileAvatar";

export interface NavbarProps {
  user?: UserProfile | null;
  profile?: UserProfile | any;
  onLogin?: () => void;
  onRegister?: () => void;
  onSwitchMode?: () => void;
  onNotifications?: () => void;
  onProfile?: () => void;
  onMenu?: () => void;
  onSearch?: () => void;
  activeMode?: "candidato" | "empresa";
  notificationCount?: number;

  // Compatibilidade com props já existentes no App.tsx
  currentTab?: string;
  setCurrentTab?: (tab: string) => void;
  currentUser?: UserProfile | null;
  onOpenAuth?: (mode?: "login" | "register") => void;
  onLogout?: () => void;
  onOpenNewJob?: () => void;
  onOpenNewProduct?: () => void;
  onSwitchAccountRole?: () => void;
  unreadNotificationsCount?: number;
  onOpenNotifications?: () => void;
  isPCMode?: boolean;
  onTogglePCMode?: () => void;
}

export function Navbar({
  user,
  profile,
  onLogin,
  onRegister,
  onSwitchMode,
  onNotifications,
  onProfile,
  onMenu,
  onSearch,
  activeMode,
  notificationCount,
  currentTab,
  setCurrentTab,
  currentUser,
  onOpenAuth,
  onLogout,
  onOpenNewJob,
  onOpenNewProduct,
  onSwitchAccountRole,
  unreadNotificationsCount,
  onOpenNotifications,
}: NavbarProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [plansDockVisible, setPlansDockVisible] = useState(false);
  const touchStartY = useRef<number | null>(null);

  const resolvedUser = user ?? currentUser ?? null;
  const resolvedProfile = profile ?? resolvedUser;
  const authenticated = Boolean(resolvedUser);

  const resolvedMode: "candidato" | "empresa" =
    activeMode ?? (resolvedUser?.role === "employer" ? "empresa" : "candidato");
  const isEmployer = resolvedMode === "empresa";
  const isAdmin = StoreService.isAdmin(resolvedUser);
  const resolvedNotificationCount =
    notificationCount ?? unreadNotificationsCount ?? 0;

  // Fotografia real do utilizador (separada por perfil Candidato vs Empresa)
  const avatarUrl = isEmployer
    ? resolvedProfile?.company?.logo_url ||
      resolvedProfile?.company_logo ||
      undefined
    : resolvedProfile?.avatar_url ||
      resolvedProfile?.photo_url ||
      undefined;

  useEffect(() => {
    setAvatarError(false);
  }, [avatarUrl, resolvedMode]);
  useEffect(() => {
    const onTouchStart = (event: TouchEvent) => {
      touchStartY.current = event.touches[0]?.clientY ?? null;
    };
    const onTouchEnd = (event: TouchEvent) => {
      if (touchStartY.current === null) return;
      const delta = (event.changedTouches[0]?.clientY ?? touchStartY.current) - touchStartY.current;
      if (delta > 28) setPlansDockVisible(true);
      else if (delta < -28) setPlansDockVisible(false);
      touchStartY.current = null;
    };
    const onWheel = (event: WheelEvent) => {
      if (event.deltaY < -8) setPlansDockVisible(true);
      else if (event.deltaY > 8) setPlansDockVisible(false);
    };
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("wheel", onWheel);
    };
  }, []);


  const handleBrandClick = () => {
    if (setCurrentTab) {
      setCurrentTab("home");
    }
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleSearchClick = () => {
    if (onSearch) {
      onSearch();
    } else if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("open-explore-search"));
    }
  };

  const handleLoginClick = () => {
    if (onLogin) {
      onLogin();
    } else if (onOpenAuth) {
      onOpenAuth("login");
    }
  };

  const handleRegisterClick = () => {
    if (onRegister) {
      onRegister();
    } else if (onOpenAuth) {
      onOpenAuth("register");
    }
  };

  const handleSwitchClick = () => {
    if (onSwitchMode) {
      onSwitchMode();
    } else if (onSwitchAccountRole) {
      onSwitchAccountRole();
    }
  };

  const handleNotificationsClick = () => {
    if (onNotifications) {
      onNotifications();
    } else if (onOpenNotifications) {
      onOpenNotifications();
    }
  };

  const handleProfileClick = () => {
    if (onProfile) {
      onProfile();
    } else if (setCurrentTab) {
      setCurrentTab("profile");
    }
  };

  const handleMenuClick = () => {
    setDrawerOpen(true);
    if (onMenu) {
      onMenu();
    }
  };

  const navigateTo = (tab: string) => {
    if (setCurrentTab) {
      setCurrentTab(tab);
    }
    setDrawerOpen(false);
  };

  const displayName = isEmployer
    ? resolvedUser?.company?.name ||
      resolvedUser?.company_name ||
      resolvedUser?.full_name ||
      "Empresa"
    : resolvedUser?.full_name || "Candidato";

  return (
    <>
      <header className="cv-header pt-safe">
        <div className="cv-header-inner">
          <button
            type="button"
            className="cv-brand"
            onClick={handleBrandClick}
            aria-label="Página inicial"
          >
            <span className="cv-brand-icon">
              <BriefcaseBusiness size={29} />
            </span>

            <span className="cv-brand-name">
              Cunene<span>Vagas</span>
            </span>
          </button>

          <div className="cv-header-actions flex items-center gap-2">
            <PWAInstallButton />
            <button
              type="button"
              className="cv-icon-button"
              onClick={handleSearchClick}
              aria-label="Pesquisar"
              title="Pesquisar na CuneneVagas"
            >
              <Search size={23} />
            </button>

            {!authenticated ? (
              <>
                <button
                  type="button"
                  className="cv-login-button"
                  onClick={handleLoginClick}
                >
                  Entrar
                </button>

                <button
                  type="button"
                  className="cv-register-button"
                  onClick={handleRegisterClick}
                >
                  Registar
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="cv-icon-button"
                  onClick={handleSwitchClick}
                  aria-label="Alternar perfil"
                  title={
                    isEmployer
                      ? "Modo empresa — Mudar para Candidato"
                      : "Modo candidato — Mudar para Empresa"
                  }
                >
                  <ArrowLeftRight size={22} />
                </button>

                <button
                  type="button"
                  className="cv-icon-button cv-notification"
                  onClick={handleNotificationsClick}
                  aria-label="Notificações"
                  title="Notificações"
                >
                  <Bell size={22} />
                  {resolvedNotificationCount > 0 && (
                    <span className="cv-notification-count">
                      {resolvedNotificationCount > 99
                        ? "99+"
                        : resolvedNotificationCount}
                    </span>
                  )}
                </button>

                <div
                  onClick={handleProfileClick}
                  className="cv-avatar-button cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label="Meu perfil"
                  title={isEmployer ? "Perfil da Empresa" : "Perfil do Candidato"}
                >
                  <ProfileAvatar user={resolvedProfile} userId={resolvedProfile?.id} size="md" />
                </div>

                <button
                  type="button"
                  className="cv-icon-button"
                  onClick={handleMenuClick}
                  aria-label="Abrir menu"
                  title="Menu de Navegação"
                >
                  <Menu size={25} />
                </button>
              </>
            )}
          </div>
        </div>

        <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-3 pb-2 sm:px-5">
          <button type="button" onClick={() => navigateTo("featured")} className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-blue-50 px-3.5 py-2 text-xs font-extrabold text-[#0866FF] hover:bg-blue-100">
            <Sparkles size={14} /> Destaques
          </button>
          <button type="button" onClick={() => navigateTo("members")} className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-blue-100 bg-white px-3.5 py-2 text-xs font-extrabold text-slate-700 hover:border-blue-300 hover:text-[#0866FF]">
            <Users size={14} /> Todos os membros
          </button>
        </div>
      </header>

      <div
        aria-hidden={!plansDockVisible}
        className={`fixed inset-x-0 bottom-0 z-[900] px-2 pb-[max(10px,env(safe-area-inset-bottom))] transition-all duration-300 ease-out ${plansDockVisible ? "translate-y-0 opacity-100" : "translate-y-[115%] opacity-0 pointer-events-none"}`}
      >
        <div className="mx-auto max-w-5xl overflow-hidden rounded-2xl border border-blue-100 bg-white/95 shadow-[0_12px_40px_rgba(15,23,42,.18)] backdrop-blur-xl">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2">
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-[.14em] text-[#0866FF]">Planos CuneneVagas</p>
              <p className="truncate text-xs font-bold text-slate-800">Mais visibilidade para o teu negócio</p>
            </div>
            <button type="button" onClick={() => setPlansDockVisible(false)} className="shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-slate-500 hover:bg-slate-100" aria-label="Ocultar planos">Ocultar</button>
          </div>
          <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto p-3">
            {[
              { name: "Destaque 24h", price: "500 Kz", image: "https://images.pexels.com/photos/36551042/pexels-photo-36551042.jpeg?cs=srgb&dl=pexels-ramyphotographer-36551042.jpg&fm=jpg" },
              { name: "Destaque 7 dias", price: "2.000 Kz", image: "https://images.pexels.com/photos/6132652/pexels-photo-6132652.jpeg?cs=srgb&dl=pexels-aderawilson-6132652.jpg&fm=jpg" },
              { name: "Loja Pro 30 dias", price: "5.000 Kz", image: "https://images.pexels.com/photos/20209020/pexels-photo-20209020.jpeg?cs=srgb&dl=pexels-kangangaphoto243-20209020.jpg&fm=jpg" },
              { name: "Campanha 7 dias", price: "10.000 Kz", image: "https://images.pexels.com/photos/7793635/pexels-photo-7793635.jpeg?cs=srgb&dl=pexels-yankrukov-7793635.jpg&fm=jpg" },
            ].map((plan) => (
              <button
                key={plan.name}
                type="button"
                onClick={() => { navigateTo("marketplace"); setPlansDockVisible(false); }}
                className="group flex w-[228px] shrink-0 snap-start items-center gap-3 rounded-2xl border border-blue-100 bg-white p-2.5 text-left shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#0866FF] hover:shadow-md focus:outline-none focus:ring-2 focus:ring-blue-300"
              >
                <img
                  src={plan.image}
                  alt="Fotografia ilustrativa do plano"
                  loading="lazy"
                  className="h-[76px] w-[82px] shrink-0 rounded-xl border border-slate-100 object-cover"
                />
                <span className="min-w-0 flex-1">
                  <span className="mb-1 block text-[9px] font-black uppercase tracking-wider text-[#0866FF]">Plano de divulgação</span>
                  <span className="block whitespace-normal text-xs font-extrabold leading-snug text-slate-800">{plan.name}</span>
                  <span className="mt-1 block text-sm font-black text-[#0866FF]">{plan.price}</span>
                  <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-slate-500 group-hover:text-[#0866FF]">Ver detalhes <ExternalLink size={11} /></span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Menu Secundário Elegante (Black & Gold Drawer) */}
      {drawerOpen && authenticated && (
        <div
          className="fixed inset-0 z-[1100] flex justify-end bg-[#1877F2]/15 backdrop-blur-xs animate-fadeIn"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="bg-[#FFFFFF] border-l border-[#1877F2]/25 w-full max-w-xs h-full shadow-2xl p-6 flex flex-col justify-between overflow-y-auto text-[#17233B]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-6">
              {/* Cabeçalho do Drawer */}
              <div className="flex items-center justify-between border-b pb-4 border-[#1877F2]/20">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-full bg-[#EFF6FF] border-2 border-[#1877F2] text-[#1877F2] flex items-center justify-center font-bold text-sm overflow-hidden shrink-0">
                    {avatarUrl && !avatarError ? (
                      <img
                        src={avatarUrl}
                        alt={displayName}
                        className="w-full h-full object-cover"
                        onError={() => setAvatarError(true)}
                      />
                    ) : (
                      <span>{displayName.charAt(0).toUpperCase()}</span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-[#1877F2] truncate">
                      {displayName}
                    </h3>
                    <span className="text-[11px] text-[#1877F2] font-semibold block">
                      {isEmployer ? "Modo Empresa Oficial" : "Modo Candidato"}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Fechar menu"
                  className="cv-drawer-btn p-2 rounded-xl text-[#667085] hover:text-[#1877F2] bg-[#F5F8FC] border border-[#1877F2]/20 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Navegação Principal */}
              <div className="space-y-1.5 text-sm font-bold">
                <span className="text-[10px] font-bold text-[#667085] uppercase tracking-wider px-2 block mb-1">
                  Navegação
                </span>

                {[
                  { id: "home", label: "Início", icon: Home },
                  { id: "jobs", label: "Vagas de Emprego", icon: Briefcase },
                  { id: "companies", label: "Empresas", icon: Building2 },
                  { id: "marketplace", label: "Marketplace", icon: ShoppingBag },
                  { id: "community", label: "Comunidade / Feed", icon: Users },
                  { id: "featured", label: "Destaques", icon: Sparkles },
                  { id: "members", label: "Todos os membros", icon: Users },
                  { id: "candidates", label: "Talentos & Candidatos", icon: UserRound },
                  { id: "exams", label: "Centro de Exames", icon: Award },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`cv-drawer-btn w-full text-left px-3.5 py-2.5 rounded-xl transition flex items-center gap-3 border ${
                      currentTab === item.id
                        ? "bg-[#1877F2]/15 text-[#1877F2] border-[#1877F2]/40"
                        : "bg-transparent text-[#17233B] border-transparent hover:bg-[#EFF6FF] hover:border-[#1877F2]/20"
                    }`}
                  >
                    <item.icon className="w-4 h-4 text-[#1877F2] shrink-0" />
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>

              {/* Área da Conta & Ações */}
              <div className="space-y-1.5 text-sm font-bold pt-2 border-t border-[#1877F2]/15">
                <span className="text-[10px] font-bold text-[#667085] uppercase tracking-wider px-2 block mb-1">
                  Minha Conta
                </span>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => navigateTo("dashboard")}
                    className="cv-drawer-btn w-full text-left px-3.5 py-2.5 rounded-xl bg-[#1877F2]/15 hover:bg-[#1877F2]/25 text-[#1877F2] font-black transition flex items-center justify-between border border-[#1877F2]/40 mb-1"
                  >
                    <div className="flex items-center gap-2.5">
                      <ShieldCheck className="w-4 h-4 text-[#1877F2]" />
                      <span>Painel de Administração</span>
                    </div>
                    <span className="text-[10px] font-black uppercase bg-[#1877F2] text-[#FFFFFF] px-2 py-0.5 rounded-full">
                      Admin
                    </span>
                  </button>
                )}

                {isEmployer ? (
                  <>
                    <button
                      type="button"
                      onClick={() => navigateTo("dashboard")}
                      className="cv-drawer-btn w-full text-left px-3.5 py-2.5 rounded-xl bg-transparent hover:bg-[#EFF6FF] text-[#17233B] border border-transparent hover:border-[#1877F2]/20 transition flex items-center gap-3"
                    >
                      <Building2 className="w-4 h-4 text-[#1877F2]" />
                      <span>Painel da Empresa</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo("profile")}
                      className="cv-drawer-btn w-full text-left px-3.5 py-2.5 rounded-xl bg-transparent hover:bg-[#EFF6FF] text-[#17233B] border border-transparent hover:border-[#1877F2]/20 transition flex items-center gap-3"
                    >
                      <Store className="w-4 h-4 text-[#1877F2]" />
                      <span>Perfil & Loja da Empresa</span>
                    </button>
                    {onOpenNewJob && (
                      <button
                        type="button"
                        onClick={() => {
                          setDrawerOpen(false);
                          onOpenNewJob();
                        }}
                        className="cv-drawer-btn w-full text-left px-3.5 py-2.5 rounded-xl bg-[#1877F2]/10 hover:bg-[#1877F2]/20 text-[#1877F2] border border-[#1877F2]/30 transition flex items-center gap-3"
                      >
                        <PlusCircle className="w-4 h-4 text-[#1877F2]" />
                        <span>Publicar Nova Vaga</span>
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => navigateTo("dashboard")}
                      className="cv-drawer-btn w-full text-left px-3.5 py-2.5 rounded-xl bg-transparent hover:bg-[#EFF6FF] text-[#17233B] border border-transparent hover:border-[#1877F2]/20 transition flex items-center gap-3"
                    >
                      <Bookmark className="w-4 h-4 text-[#1877F2]" />
                      <span>Minhas Candidaturas</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo("profile")}
                      className="cv-drawer-btn w-full text-left px-3.5 py-2.5 rounded-xl bg-transparent hover:bg-[#EFF6FF] text-[#17233B] border border-transparent hover:border-[#1877F2]/20 transition flex items-center gap-3"
                    >
                      <FileText className="w-4 h-4 text-[#1877F2]" />
                      <span>Meu Currículo & Perfil</span>
                    </button>
                  </>
                )}

                {onOpenNewProduct && (
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      onOpenNewProduct();
                    }}
                    className="cv-drawer-btn w-full text-left px-3.5 py-2.5 rounded-xl bg-transparent hover:bg-[#EFF6FF] text-[#1877F2] border border-transparent hover:border-[#1877F2]/20 transition flex items-center gap-3"
                  >
                    <PlusCircle className="w-4 h-4 text-[#1877F2]" />
                    <span>+ Criar Anúncio</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    handleNotificationsClick();
                  }}
                  className="cv-drawer-btn w-full text-left px-3.5 py-2.5 rounded-xl bg-transparent hover:bg-[#EFF6FF] text-[#17233B] border border-transparent hover:border-[#1877F2]/20 transition flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <Bell className="w-4 h-4 text-[#1877F2]" />
                    <span>Notificações</span>
                  </div>
                  {resolvedNotificationCount > 0 && (
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-[#1877F2] text-[#FFFFFF]">
                      {resolvedNotificationCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo("dashboard")}
                  className="cv-drawer-btn w-full text-left px-3.5 py-2.5 rounded-xl bg-transparent hover:bg-[#EFF6FF] text-[#17233B] border border-transparent hover:border-[#1877F2]/20 transition flex items-center gap-3"
                >
                  <Settings className="w-4 h-4 text-[#1877F2]" />
                  <span>Configurações</span>
                </button>

                <a
                  href="https://konectaangola.netlify.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setDrawerOpen(false)}
                  className="cv-drawer-btn w-full text-left px-3.5 py-2.5 rounded-xl bg-[#F5F8FC] hover:bg-[#EAF3FF] text-[#1877F2] transition flex items-center justify-between border border-[#1877F2]/30 cursor-pointer my-1"
                >
                  <div className="flex flex-col">
                    <span className="font-bold text-xs">Konecta Angola</span>
                    <span className="text-[10px] text-[#667085]">Plataforma mãe</span>
                  </div>
                  <ExternalLink className="w-4 h-4 text-[#1877F2] shrink-0" />
                </a>

                {!isInsideAPKApp() && (
                  <a
                    href={APK_DOWNLOAD_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setDrawerOpen(false)}
                    className="w-full text-left px-3.5 py-2.5 rounded-xl bg-[#F5F8FC] hover:bg-[#EAF3FF] text-[#1877F2] transition flex items-center justify-between border border-[#1877F2]/30 cursor-pointer my-1"
                  >
                    <div className="flex items-center gap-2.5">
                      <Smartphone className="w-4 h-4 text-[#1877F2]" />
                      <span className="font-bold text-xs">
                        Baixar App Android (.APK)
                      </span>
                    </div>
                    <Download className="w-4 h-4 text-[#1877F2]" />
                  </a>
                )}
              </div>

              {/* Alternar Tipo de Perfil */}
              <div className="p-3.5 bg-[#F5F8FC] rounded-2xl border border-[#1877F2]/25 space-y-2">
                <span className="text-[11px] font-bold text-[#667085] uppercase tracking-wider block">
                  Tipo de Perfil ({isEmployer ? "Empresa" : "Candidato"})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    handleSwitchClick();
                    setDrawerOpen(false);
                  }}
                  className="cv-drawer-btn w-full bg-[#EFF6FF] hover:bg-[#EAF3FF] border border-[#1877F2]/30 text-[#1877F2] font-bold px-3 py-2 rounded-xl text-xs transition flex items-center justify-center gap-2"
                >
                  <ArrowLeftRight className="w-4 h-4 text-[#1877F2]" />
                  <span>
                    {isEmployer
                      ? "Alternar para Candidato"
                      : "Alternar para Empresa"}
                  </span>
                </button>
              </div>
            </div>

            {/* Terminar Sessão */}
            <div className="pt-4 mt-6 border-t border-[#1877F2]/20">
              <button
                type="button"
                onClick={() => {
                  onLogout?.();
                  setDrawerOpen(false);
                }}
                className="cv-drawer-btn w-full bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-red-500/30 text-red-400 font-bold px-4 py-2.5 rounded-xl text-xs transition flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>Terminar Sessão</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default Navbar;
