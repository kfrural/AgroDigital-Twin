import type { PropsWithChildren } from "react";
import PublicFooter from "@/components/public/PublicFooter";
import PublicHeader from "@/components/public/PublicHeader";

export default function PublicShell({ children }: PropsWithChildren) {
  return (
    <div className="public-shell">
      <a className="skip-link" href="#conteudo-principal">Pular para o conteúdo</a>
      <PublicHeader />
      <div id="conteudo-principal" tabIndex={-1}>
        {children}
      </div>
      <PublicFooter />
    </div>
  );
}
