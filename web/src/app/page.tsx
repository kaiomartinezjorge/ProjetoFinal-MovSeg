import Image from "next/image";
import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowDown, ArrowDownRight, ArrowRight, ArrowUpRight, Camera, Fingerprint, Monitor,
  ScanLine, Smartphone,
} from "lucide-react";
import { MovSegBrand } from "@/components/MovSegBrand";
import { ETAPAS } from "@/lib/rastreabilidade";
import type { EtapaRastreabilidade } from "@/lib/types";
import styles from "./landing.module.css";

const etapas = Object.keys(ETAPAS) as EtapaRastreabilidade[];

export function generateMetadata(): Metadata {
  const origem = process.env.MOVSEG_WEB_ORIGIN;
  return {
    robots: { index: true, follow: true },
    ...(origem ? {
      metadataBase: new URL(origem),
      alternates: { canonical: "/" },
      openGraph: {
        type: "website",
        locale: "pt_BR",
        title: "MovSeg | Rastreabilidade moveleira",
        description: "Acompanhe a conferência de cada móvel da fábrica à entrega.",
        url: "/",
        images: [{ url: "/movseg-expedicao.webp", alt: "Conferência do móvel na expedição" }],
      },
    } : {}),
  };
}
const conferencias: Record<EtapaRastreabilidade, string> = {
  FABRICACAO: "Condições das peças produzidas",
  INSPECAO: "Qualidade e acabamento",
  EMBALAGEM: "Proteções e lacre",
  EXPEDICAO: "Condições do carregamento",
  TRANSPORTE: "Vistoria da carga em rota",
  RECEBIMENTO: "Condição dos volumes na chegada",
  POS_ENTREGA: "Condição final do móvel",
};

export default function LandingPage() {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <MovSegBrand className="movseg-brand--transparent" />
          <nav aria-label="Navegação principal" className={styles.nav}>
            <a href="#fluxo">Como funciona</a>
            <a href="#plataformas">Plataformas</a>
          </nav>
          <Link href="/login" className={styles.headerAction}>Acessar portal <ArrowUpRight size={16} aria-hidden="true" /></Link>
        </div>
      </header>

      <main className={styles.content}>
        <section className={styles.hero} aria-labelledby="hero-title">
          <div className={`${styles.heroCopy} route-surface`}>
            <p className={styles.eyebrow}>Rastreabilidade de móveis</p>
            <h1 id="hero-title">Da fábrica<br className={styles.heroBreak} /> à entrega<span>.</span></h1>
            <p className={styles.lead}>Cada móvel tem uma etiqueta e um histórico. A equipe registra as conferências em fotos e vídeos ao longo de sete etapas.</p>
            <div className={styles.heroActions}>
              <Link href="/rastreio" className={styles.primaryAction}><ScanLine size={19} aria-hidden="true" /> Consultar rastreio <ArrowRight size={17} aria-hidden="true" /></Link>
              <a href="#fluxo" className={styles.secondaryAction}>Conhecer o fluxo <ArrowDown size={15} aria-hidden="true" /></a>
            </div>
          </div>
          <figure className={styles.heroVisual}>
            <Image
              src="/movseg-expedicao.webp"
              alt="Funcionário fotografando a embalagem de um móvel na expedição"
              fill preload
              sizes="(max-width: 800px) 100vw, (max-width: 1320px) 50vw, 640px"
              className={styles.heroImage}
            />
            <figcaption className={styles.caption}>
              <span className={styles.captionIcon}><Camera size={19} aria-hidden="true" /></span>
              <span><strong>Conferência na expedição</strong><small>Ilustração de um registro fotográfico</small></span>
            </figcaption>
          </figure>
        </section>

        <section id="fluxo" className={styles.flow} aria-labelledby="flow-title">
          <div className={styles.sectionHead}>
            <div>
              <h2 id="flow-title">Cada etapa deixa um registro.</h2>
            </div>
            <p>As evidências mostram quando um dano foi percebido. A equipe compara os registros para apurar sua origem.</p>
          </div>
          <div className={styles.flowGrid}>
            {[{ titulo: "Etapas internas", inicio: 0, fim: 3 }, { titulo: "Da expedição à entrega", inicio: 3, fim: 7 }].map(({ titulo, inicio, fim }) => (
              <div className={styles.flowGroup} key={titulo}>
                <h3>{titulo}</h3>
                <ol className={styles.checkpoints} start={inicio + 1}>
                  {etapas.slice(inicio, fim).map((etapa, indice) => (
                    <li key={etapa}>
                      <span className={styles.stepNumber} aria-hidden="true">{String(inicio + indice + 1).padStart(2, "0")}</span>
                      <div><h4>{ETAPAS[etapa]}</h4><p>{conferencias[etapa]}</p></div>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </section>

        <section id="plataformas" className={styles.platforms} aria-labelledby="platform-title">
          <div className={styles.sectionHead}>
            <div>
              <h2 id="platform-title">Onde a equipe trabalha.</h2>
            </div>
          </div>
          <div className={styles.platformGrid}>
            <article className={styles.platformCard}>
              <div className={styles.platformLabel}><Smartphone size={20} aria-hidden="true" /> Aplicativo móvel</div>
              <h3>Registre no local.</h3>
              <p>Identifique o móvel pela etiqueta, preencha a conferência e anexe uma foto ou um vídeo da etapa.</p>
            </article>
            <article className={`${styles.platformCard} ${styles.portalCard} route-surface`}>
              <div className={styles.platformLabel}><Monitor size={20} aria-hidden="true" /> Portal web</div>
              <h3>Acompanhe por pedido.</h3>
              <p>Compare evidências, verifique a integridade do histórico e consulte os pareceres de assistência.</p>
              <Link href="/login" className={styles.portalAction}>Acessar portal <ArrowUpRight size={16} aria-hidden="true" /></Link>
            </article>
          </div>
        </section>

        <section className={styles.lookup} aria-labelledby="lookup-title">
          <span className={styles.lookupIcon}><Fingerprint size={28} strokeWidth={1.65} aria-hidden="true" /></span>
          <div>
            <h2 id="lookup-title">Tem o código da etiqueta?</h2>
            <p>Veja a situação do móvel, as etapas e seus horários, sem login.</p>
          </div>
          <Link href="/rastreio" className={styles.primaryAction}>Consultar rastreio <ArrowDownRight size={17} aria-hidden="true" /></Link>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <MovSegBrand className="movseg-brand--transparent" />
          <p>Móveis Matos &amp; Lopes · Projeto Integrador SENAI Ponte Nova</p>
          <Link href="/privacidade">Privacidade</Link>
        </div>
      </footer>
    </div>
  );
}
