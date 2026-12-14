"use client";

import { useReportWebVitals } from "next/web-vitals";
import { useEffect } from "react";
import { getSavedUser } from "@/lib/api";

export function medir(evento: string, valor: number) {
  if (process.env.NEXT_PUBLIC_MOVSEG_METRICAS !== "true" || !getSavedUser()) return;
  void fetch("/api/v1/dashboard/metricas", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ evento, valor }),
    keepalive: true,
    cache: "no-store",
  }).catch(() => {});
}

function registrar({ name, value }: { name: string; value: number }) {
  if (["LCP", "INP", "CLS"].includes(name)) medir(name, value);
}

export function Metricas() {
  useReportWebVitals(registrar);
  useEffect(() => {
    const falha = () => medir("ERRO_WEB", 1);
    window.addEventListener("error", falha);
    window.addEventListener("unhandledrejection", falha);
    return () => {
      window.removeEventListener("error", falha);
      window.removeEventListener("unhandledrejection", falha);
    };
  }, []);
  return null;
}
