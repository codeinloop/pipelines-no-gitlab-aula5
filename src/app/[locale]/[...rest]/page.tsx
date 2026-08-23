import { notFound } from "next/navigation";

// Catch-all dentro de [locale]: qualquer URL não mapeada cai aqui e dispara o
// not-found.tsx do segmento, que renderiza a página 404 localizada DENTRO do
// layout (header + footer). Sem isto, URLs desconhecidas caem no 404 default
// do Next, sem shell e sem i18n.
export default function CatchAllNotFound(): never {
  notFound();
}
