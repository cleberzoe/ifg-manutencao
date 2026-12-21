import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/core/util";

const controle =
  "w-full rounded-md border border-borda-controle bg-superficie px-3 py-2 text-base text-texto min-h-11 placeholder:text-texto-suave transition-colors hover:border-texto-suave aria-[invalid=true]:border-perigo aria-[invalid=true]:border-2";

interface Base {
  rotulo: string;
  ajuda?: ReactNode;
  erro?: string;
  opcional?: boolean;
}

function Moldura({ id, rotulo, ajuda, erro, opcional, children }: Base & { id: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-[0.9375rem] font-medium">
        {rotulo}
        {opcional && <span className="font-normal text-texto-suave"> (opcional)</span>}
      </label>
      {ajuda && (
        <p id={`${id}-ajuda`} className="text-sm text-texto-suave">
          {ajuda}
        </p>
      )}
      {children}
      {erro && (
        <p id={`${id}-erro`} className="text-sm font-medium text-perigo" role="alert">
          {erro}
        </p>
      )}
    </div>
  );
}

function descrito(id: string, ajuda?: ReactNode, erro?: string) {
  return [ajuda ? `${id}-ajuda` : null, erro ? `${id}-erro` : null].filter(Boolean).join(" ") || undefined;
}

export function Campo({ rotulo, ajuda, erro, opcional, className, id, ...props }: Base & InputHTMLAttributes<HTMLInputElement>) {
  const gerado = useId();
  const cid = id ?? gerado;
  return (
    <Moldura id={cid} rotulo={rotulo} ajuda={ajuda} erro={erro} opcional={opcional}>
      <input
        id={cid}
        aria-invalid={erro ? true : undefined}
        aria-describedby={descrito(cid, ajuda, erro)}
        required={!opcional && props.required !== false ? props.required : undefined}
        className={cn(controle, className)}
        {...props}
      />
    </Moldura>
  );
}

export function AreaTexto({ rotulo, ajuda, erro, opcional, className, id, ...props }: Base & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const gerado = useId();
  const cid = id ?? gerado;
  return (
    <Moldura id={cid} rotulo={rotulo} ajuda={ajuda} erro={erro} opcional={opcional}>
      <textarea
        id={cid}
        aria-invalid={erro ? true : undefined}
        aria-describedby={descrito(cid, ajuda, erro)}
        className={cn(controle, "min-h-24", className)}
        {...props}
      />
    </Moldura>
  );
}

export function Selecao({
  rotulo,
  ajuda,
  erro,
  opcional,
  className,
  id,
  children,
  ...props
}: Base & SelectHTMLAttributes<HTMLSelectElement>) {
  const gerado = useId();
  const cid = id ?? gerado;
  return (
    <Moldura id={cid} rotulo={rotulo} ajuda={ajuda} erro={erro} opcional={opcional}>
      <select
        id={cid}
        aria-invalid={erro ? true : undefined}
        aria-describedby={descrito(cid, ajuda, erro)}
        className={cn(controle, className)}
        {...props}
      >
        {children}
      </select>
    </Moldura>
  );
}
