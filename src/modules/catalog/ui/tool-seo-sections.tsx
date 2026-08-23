import type { Locale } from "@/shared/types/locale";

import { listRelatedTools, type CatalogToolSlug } from "../domain/registry";
import { getToolboxContent } from "./catalog-content";
import { ToolCard } from "./tool-card";
import type { ToolSeoContent } from "./tool-seo-content";

/**
 * Conteúdo editorial da página de ferramenta (SEO + onboarding): o que faz,
 * pra quem é, quando usar, FAQ e ferramentas relacionadas. Renderizado abaixo
 * da ferramenta pra não atrapalhar o uso above-the-fold.
 */
export function ToolSeoSections({
  locale,
  slug,
  seo,
}: {
  locale: Locale;
  slug: CatalogToolSlug;
  seo: ToolSeoContent;
}) {
  const toolbox = getToolboxContent(locale);
  const related = listRelatedTools(slug).filter((tool) => !tool.requiresAuth);

  return (
    <div className="mt-12 space-y-10 border-t border-border pt-10">
      <section className="grid gap-8 lg:grid-cols-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">{seo.aboutTitle}</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{seo.about}</p>
        </div>
        <div>
          <h2 className="text-base font-semibold text-foreground">{seo.whoForTitle}</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{seo.whoFor}</p>
        </div>
        <div>
          <h2 className="text-base font-semibold text-foreground">{seo.whenToUseTitle}</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{seo.whenToUse}</p>
        </div>
      </section>

      {seo.faq.length > 0 ? (
        <section>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">{toolbox.faqTitle}</h2>
          <dl className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {seo.faq.map((entry) => (
              <div key={entry.question} className="rounded-xl border border-border bg-card p-5">
                <dt className="text-sm font-semibold text-foreground">{entry.question}</dt>
                <dd className="mt-2 text-sm leading-relaxed text-muted-foreground">{entry.answer}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      {related.length > 0 ? (
        <section>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">{toolbox.relatedToolsTitle}</h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((tool) => (
              <li key={tool.slug} className="h-full">
                <ToolCard slug={tool.slug} locale={locale} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
