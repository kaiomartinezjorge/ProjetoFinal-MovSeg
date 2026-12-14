"use client";

import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Monitor, UserRound } from "lucide-react";
import { MovSegBrand } from "@/components/MovSegBrand";
import { api, limparSessaoLegada, saveSession } from "@/lib/api";

const aoHidratar = () => () => {};

export default function LoginPage() {
  const router = useRouter();
  const pronta = useSyncExternalStore(aoHidratar, () => true, () => false);
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  useEffect(limparSessaoLegada, []);

  async function entrar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (enviando) return;
    const campos = new FormData(event.currentTarget);
    const login = String(campos.get("username") ?? "").trim();
    const senha = String(campos.get("password") ?? "");
    if (!login || !senha.trim()) {
      setErro("Informe seu e-mail ou matrícula e sua senha.");
      return;
    }
    setErro(null);
    setEnviando(true);
    try {
      const resposta = await api.login(login, senha);
      saveSession(resposta.usuario);
      router.replace("/painel");
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Falha na autenticação.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="route-paper min-h-screen bg-brand-paper text-brand-ink">
      <header className="mx-auto flex w-[calc(100%_-_2rem)] max-w-[1248px] items-center justify-between gap-3 border-b border-brand-warm-line py-2.5 sm:py-3">
        <MovSegBrand className="movseg-brand--transparent" />
        <Link href="/rastreio" className="action-secondary">Consultar rastreio</Link>
      </header>
      <div className="mx-auto grid w-[calc(100%_-_2rem)] max-w-5xl gap-3 py-5 md:grid-cols-[1.08fr_1fr] md:gap-4 md:py-16">
        <section className="route-surface flex flex-col justify-center rounded-[1.5rem] p-5 sm:p-7 md:p-10">
          <span className="route-mark"><Monitor size={21} aria-hidden="true" /></span>
          <h1 className="font-headline mt-4 max-w-sm text-3xl leading-none font-bold tracking-[-.055em] sm:text-4xl md:mt-6 lg:text-6xl">Acompanhe seus pedidos<span className="text-brand-clay">.</span></h1>
          <p className="mt-3 max-w-sm text-sm text-brand-light md:mt-5 md:text-base">Consulte as etapas, fotos, vídeos e ocorrências de cada móvel, da fábrica à entrega.</p>
        </section>
        <form method="post" onSubmit={entrar} className="portal-surface flex flex-col gap-5 p-5 sm:p-7 md:p-9" aria-busy={enviando}>
          <div>
            <h2 className="font-headline text-3xl font-bold tracking-[-.045em]">Entrar no portal</h2>
            <p className="mt-1 text-brand-muted">Use suas credenciais de trabalho.</p>
          </div>
          <div>
            <label htmlFor="login" className="mb-2 block text-sm font-semibold">E-mail ou matrícula</label>
            <div className="relative">
              <UserRound size={17} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-brand-steel" aria-hidden="true" />
              <input
                id="login"
                name="username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={160}
                required
                className="form-field h-12 pl-11 text-base"
              />
            </div>
          </div>
          <div>
            <label htmlFor="senha" className="mb-2 block text-sm font-semibold">Senha</label>
            <div className="relative">
              <LockKeyhole size={17} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-brand-steel" aria-hidden="true" />
              <input
                id="senha"
                name="password"
                type={mostrarSenha ? "text" : "password"}
                autoComplete="current-password"
                maxLength={72}
                required
                className="form-field h-12 pr-12 pl-11 text-base"
              />
              <button
                type="button"
                onClick={() => setMostrarSenha(!mostrarSenha)}
                aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
                className="absolute inset-y-0 right-0 grid w-12 cursor-pointer place-items-center rounded-lg text-brand-steel focus-visible:outline-2 focus-visible:outline-brand-steel"
              >
                {mostrarSenha ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </div>
          {erro && <p role="alert" className="rounded-lg bg-[#fdf0ec] p-3 text-sm text-[#8e3225]">{erro}</p>}
          <button type="submit" disabled={!pronta || enviando} className="action-primary min-h-12">
            {enviando ? "Entrando…" : "Entrar"} <ArrowRight size={17} aria-hidden="true" />
          </button>
        </form>
      </div>
    </main>
  );
}
