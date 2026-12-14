import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacidade no MovSeg",
  robots: { index: true, follow: true },
};

export default function Privacidade() {
  const controlador = process.env.MOVSEG_CONTROLADOR;
  const contato = process.env.MOVSEG_PRIVACIDADE_EMAIL;
  const retencao = process.env.MOVSEG_RETENCAO_TEXTO;
  return (
    <main className="route-paper min-h-screen px-4 py-10">
      <article className="portal-surface prose mx-auto max-w-2xl space-y-4 p-6 sm:p-10">
        <Link href="/" className="font-semibold text-brand-steel underline">Voltar ao MovSeg</Link>
        <h1 className="text-3xl font-bold">Privacidade no MovSeg</h1>
        {controlador && <p>Responsável pelo tratamento: {controlador}.</p>}
        <h2 className="text-xl font-semibold">Dados usados pelo sistema</h2>
        <p>Contas de trabalho identificam a equipe que registra e consulta operações. Pedidos podem conter o nome do destinatário e a cidade. A equipe pode anexar fotos, vídeos e observações. A localização é coletada quando a pessoa solicita a captura e concede a permissão no aparelho.</p>
        <h2 className="text-xl font-semibold">Finalidade e acesso</h2>
        <p>Os dados apoiam o acompanhamento dos móveis, a apuração de avarias e o atendimento. O acesso interno segue o perfil e a unidade atribuída. O rastreio por etiqueta apresenta o produto, as etapas e os resultados da movimentação.</p>
        <p>Quando ativado, o diagnóstico envia à própria API o tipo de falha ou indicador de desempenho e um valor numérico durante a sessão autenticada. O indicador agregado não inclui o conteúdo dos pedidos.</p>
        <h2 className="text-xl font-semibold">Retenção e direitos</h2>
        <p>{retencao ?? "As solicitações são analisadas conforme a finalidade do registro e as obrigações aplicáveis à operação."}</p>
        <p>Para solicitar confirmação de tratamento, acesso, correção ou exclusão quando cabível, informe como você se relaciona com a operação. Para sua segurança, evite incluir documentos pessoais no primeiro contato.</p>
        <h2 className="text-xl font-semibold">Exclusão de conta e dados</h2>
        <p>As contas são fornecidas pela empresa. Use o canal abaixo para pedir a exclusão da conta e dos dados associados. A equipe confirmará sua identidade e informará quais registros precisam ser mantidos e por quanto tempo.</p>
        {contato ? <a className="font-semibold text-brand-steel underline" href={`mailto:${contato}?subject=Privacidade%20MovSeg`}>Solicitar por e-mail a {contato}</a>
          : <p>Entre em contato com a equipe responsável pelo ambiente MovSeg que você utiliza.</p>}
      </article>
    </main>
  );
}
