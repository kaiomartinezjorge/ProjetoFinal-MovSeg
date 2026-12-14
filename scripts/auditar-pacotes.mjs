import { readFile } from "node:fs/promises";

const ler = (arquivo) => readFile(new URL("../" + arquivo, import.meta.url), "utf8");
const maven = (await ler("backend/build/reports/pacotes-runtime.txt")).trim().split(/\r?\n/);
const pub = (await ler("mobile/pubspec.lock")).split(/^  (?=\w+:\s*$)/m)
  .filter((bloco) => bloco.includes("source: hosted"));
if (!pub.length || !maven[0]) throw new Error("Inventário de dependências incompleto.");
const consultas = [
  ...maven.map((linha) => {
    const [grupo, nome, version] = linha.split(":");
    return { package: { ecosystem: "Maven", name: grupo + ":" + nome }, version };
  }),
  ...pub.map((bloco) => {
    const name = bloco.match(/^    name: (\S+)\s*$/m)?.[1] ?? bloco.split(":")[0];
    const version = bloco.match(/^    version: "([^"]+)"/m)?.[1];
    if (!version || !/^\w+$/.test(name)) throw new Error("Entrada inválida em pubspec.lock");
    return { package: { ecosystem: "Pub", name }, version };
  }),
];
console.log(`Consultando OSV para ${maven.length} artefatos Maven e ${pub.length} pacotes Pub.`);
for (let i = 0; i < consultas.length; i += 100) {
  const queries = consultas.slice(i, i + 100);
  const response = await fetch("https://api.osv.dev/v1/querybatch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ queries }),
    signal: AbortSignal.timeout(45000),
  });
  if (!response.ok) throw new Error(`OSV indisponível (HTTP ${response.status})`);
  const { results } = await response.json();
  if (queries.length !== results.length) throw new Error("Auditoria incompleta.");
  results.forEach(({ vulns, next_page_token }, indice) => {
    if (!vulns?.length && !next_page_token) return;
    const { package: pacote, version } = queries[indice];
    console.error(pacote.name, version, vulns?.map(({ id }) => id).join(", "), next_page_token ? "(lista parcial)" : "");
    process.exitCode = 1;
  });
}
if (!process.exitCode) console.log("Nenhum aviso retornado pelo OSV.");
