import { FileText } from "lucide-react";

/** Documento da nota ao lado dos campos, para conferir sem trocar de aba. */
export function VisualizadorArquivo({ anexoId, mime, nome }: { anexoId: string; mime: string; nome: string | null }) {
  const url = `/api/arquivos/${anexoId}`;
  return (
    <div className="flex flex-col gap-2 lg:sticky lg:top-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="truncate text-texto-suave">{nome ?? "Documento da nota"}</span>
        <a href={url} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center gap-1.5 font-medium">
          <FileText aria-hidden className="size-4" /> Abrir em outra aba
          <span className="sr-only"> (abre em nova aba)</span>
        </a>
      </div>
      {mime === "application/pdf" ? (
        <iframe src={url} title={`Documento da nota: ${nome ?? "PDF"}`} className="h-[70vh] w-full rounded-lg border border-borda bg-bg-sutil lg:h-[80vh]" />
      ) : mime.startsWith("image/") ? (
        // eslint-disable-next-line @next/next/no-img-element -- arquivo privado servido pela API, sem otimização
        <img src={url} alt={`Documento da nota: ${nome ?? "imagem"}`} className="max-h-[80vh] w-full rounded-lg border border-borda object-contain" />
      ) : null}
    </div>
  );
}
