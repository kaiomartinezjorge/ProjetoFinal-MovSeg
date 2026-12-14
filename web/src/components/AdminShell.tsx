"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Boxes,
  ClipboardCheck,
  ClipboardList,
  LogOut,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { MovSegBrand } from "@/components/MovSegBrand";
import { api, ApiError, limparSessaoLegada, saveSession } from "@/lib/api";
import type { PerfilUsuario, Usuario } from "@/lib/types";

const NAV_ITEMS = [
  { href: "/painel", label: "Pedidos", icon: ClipboardList },
  { href: "/operacoes", label: "Operações", icon: Boxes },
  { href: "/checklists", label: "Checklists", icon: ClipboardCheck },
  { href: "/ocorrencias", label: "Assistência técnica", icon: TriangleAlert },
  { href: "/auditoria", label: "Auditoria", icon: ShieldCheck },
];

const PERFIS: Record<PerfilUsuario, string> = {
  ADMIN: "Administração",
  SUPERVISOR_QUALIDADE: "Supervisão de qualidade",
  ENTREGADOR: "Entrega",
  OPERADOR_FABRICA: "Operação fabril",
  INSPETOR: "Inspeção",
  INTEGRACAO_API: "Integração",
};

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<Usuario | null>(null);
  const [erroSessao, setErroSessao] = useState(false);
  const [verificacao, setVerificacao] = useState(0);
  const [falhaSaida, setFalhaSaida] = useState(false);
  const [saindo, setSaindo] = useState(false);

  useEffect(() => {
    limparSessaoLegada();
    let ativo = true;
    const atualizarSessao = () => {
      setUser(null);
      router.replace("/login");
    };
    window.addEventListener("movseg-sessao-expirada", atualizarSessao);
    api.me().then((usuario) => {
      if (!ativo) return;
      saveSession(usuario);
      setUser(usuario);
    }).catch((erro: unknown) => {
      if (!ativo) return;
      if (erro instanceof ApiError && (erro.status === 401 || erro.status === 403)) {
        router.replace("/login");
        return;
      }
      setErroSessao(true);
    });
    return () => {
      ativo = false;
      window.removeEventListener("movseg-sessao-expirada", atualizarSessao);
    };
  }, [router, verificacao]);

  if (!user) {
    return (
      <main className="route-paper grid min-h-screen place-items-center bg-brand-paper p-6 text-brand-ink">
        {erroSessao ? (
          <div className="portal-surface p-5 text-center">
            <p role="alert">Não foi possível verificar a sessão.</p>
            <button type="button" onClick={() => { setErroSessao(false); setVerificacao((atual) => atual + 1); }} className="mt-2 text-sm font-semibold text-brand-steel hover:underline">Tentar novamente</button>
          </div>
        ) : <p role="status">Validando sessão…</p>}
      </main>
    );
  }

  async function handleLogout() {
    if (saindo) return;
    setSaindo(true);
    setFalhaSaida(false);
    try {
      await api.logout();
      setUser(null);
      router.replace("/login");
    } catch {
      setFalhaSaida(true);
      setSaindo(false);
    }
  }

  return (
    <div className="route-paper min-h-screen bg-brand-paper text-brand-ink lg:grid lg:grid-cols-[14.5rem_minmax(0,1fr)] print:block print:bg-white print:bg-none">
      <aside className="route-surface bg-brand-ink text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto">
        {falhaSaida && <p role="alert" className="px-4 pt-3 text-sm">Não foi possível encerrar a sessão. Tente novamente.</p>}
        <div className="mx-3 flex items-center justify-between gap-3 border-b border-white/12 px-1 py-2.5 lg:mx-4 lg:px-2 lg:py-5">
          <MovSegBrand className="border border-white/12 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-cream" />
          <button
            type="button"
            onClick={handleLogout}
            disabled={saindo}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm text-brand-light hover:bg-white/10 lg:hidden"
          >
            <LogOut size={17} aria-hidden="true" /> Sair
          </button>
        </div>
        <nav aria-label="Portal operacional" className="flex gap-1.5 overflow-x-auto px-3 py-3 lg:flex-col lg:overflow-visible lg:px-4 lg:py-5">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const current = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={current ? "page" : undefined}
                className={`flex min-h-11 shrink-0 items-center gap-2.5 rounded-xl border px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-cream ${current ? "border-brand-clay/30 bg-brand-clay/14 text-brand-cream" : "border-transparent text-brand-light hover:bg-white/10 hover:text-white"}`}
              >
                <Icon size={18} className={`shrink-0 ${current ? "text-brand-clay" : ""}`} aria-hidden="true" />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto hidden px-4 pb-5 lg:block">
          <div className="rounded-xl border border-white/12 bg-white/6 px-3 py-3.5">
            <p className="truncate text-sm font-semibold" title={user.nome}>{user.nome}</p>
            <p className="mt-0.5 text-xs text-brand-light">{PERFIS[user.perfil]}</p>
            <button type="button" disabled={saindo} onClick={handleLogout} className="-ml-2 mt-3 flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm text-brand-light hover:bg-white/10">
              <LogOut size={17} aria-hidden="true" /> Sair da conta
            </button>
          </div>
        </div>
      </aside>

      <div className="min-w-0 print-full">
        <header className="flex min-h-15 flex-wrap items-center justify-between gap-2 border-b border-brand-warm-line bg-brand-paper/85 px-4 py-2.5 sm:px-6 lg:px-8">
          <span className="text-sm font-semibold">Móveis Matos &amp; Lopes</span>
          <Link href="/rastreio" className="action-secondary min-h-9 text-brand-copper">Consulta pública <ArrowUpRight size={15} aria-hidden="true" /></Link>
        </header>
        <main className="mx-auto max-w-[100rem] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
