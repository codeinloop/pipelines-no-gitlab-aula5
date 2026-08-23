import type { Locale } from "@/shared/types/locale";

import type { CatalogToolSlug } from "../domain/registry";

export interface ToolFaqEntry {
  readonly question: string;
  readonly answer: string;
}

export interface ToolSeoContent {
  /** Título único da página (~50–60 chars), nunca genérico tipo "Tools". */
  readonly seoTitle: string;
  /** Meta description (~140–160 chars). */
  readonly seoDescription: string;
  readonly aboutTitle: string;
  readonly about: string;
  readonly whoForTitle: string;
  readonly whoFor: string;
  readonly whenToUseTitle: string;
  readonly whenToUse: string;
  readonly faq: readonly ToolFaqEntry[];
}

const CONTENT: Record<Locale, Record<CatalogToolSlug, ToolSeoContent>> = {
  en: {
    "dns-lookup": {
      seoTitle: "DNS Lookup — Check A, MX, TXT, NS & CNAME Records Online",
      seoDescription:
        "Free online DNS lookup for developers. Query A, AAAA, MX, TXT, NS, CNAME, and SOA records for any domain — no signup, with shareable result links.",
      aboutTitle: "What this tool does",
      about:
        "This tool queries the public DNS records of a domain and lays them out in a readable table: A and AAAA (IP addresses), MX (mail routing), TXT (SPF, DKIM, DMARC, and verification records), plus NS, CNAME, and SOA. Lookups run on the Codetools backend, so results reflect what public resolvers actually return rather than your local cache.",
      whoForTitle: "Who it's for",
      whoFor:
        "Backend developers, SREs, and support engineers who need to confirm what a domain really resolves to — without reaching for dig or nslookup on every machine.",
      whenToUseTitle: "When to use it",
      whenToUse:
        "Use it when you're debugging email deliverability and need to verify SPF, DKIM, or DMARC TXT records, or when you're migrating DNS providers and want to confirm the new records have propagated. It's also handy when a service's domain verification step keeps failing and you need to see the record that is actually being served.",
      faq: [
        {
          question: "Why do I see different results than dig on my machine?",
          answer:
            "Your local resolver may be serving cached records. This lookup runs from the Codetools backend, so it reflects the current public answer — though TTLs and propagation delays can still cause temporary differences between resolvers.",
        },
        {
          question: "Does this tool show every DNS record type?",
          answer:
            "It queries the most common types: A, AAAA, MX, TXT, NS, CNAME, and SOA. Less common types such as SRV or CAA are not included yet.",
        },
        {
          question: "Can I share a lookup result with a teammate?",
          answer:
            "Yes. The domain is part of the URL, so copying the link from the address bar lets anyone rerun the exact same lookup instantly.",
        },
      ],
    },
    whois: {
      seoTitle: "WHOIS Lookup — Domain Registration Data via RDAP & WHOIS",
      seoDescription:
        "Free WHOIS lookup with RDAP-first data: see the registrar, creation and expiration dates, statuses, and nameservers of any domain. No signup needed.",
      aboutTitle: "What this tool does",
      about:
        "This tool retrieves the registration data of a domain, querying RDAP first — the structured, standardized successor to WHOIS — and falling back to classic WHOIS when a registry doesn't support it. The output is normalized: registrar, lifecycle dates, domain statuses, and nameservers in the same shape regardless of the TLD.",
      whoForTitle: "Who it's for",
      whoFor:
        "Domain investors, security analysts, and indie hackers who need registration facts fast — whether they're vetting a domain purchase or investigating a suspicious sender.",
      whenToUseTitle: "When to use it",
      whenToUse:
        "Run a lookup before buying or making an offer on a domain, to see when it was registered and when it expires. It's equally useful when you're triaging a phishing report and want to know how recently a domain was created, or when a client asks who currently manages their domain.",
      faq: [
        {
          question: "Why is WHOIS data missing for some domains?",
          answer:
            "Since GDPR, most registries redact personal contact data, and some TLDs omit entire fields or rate limit automated queries. Missing data usually reflects registry policy, not a problem with the domain itself.",
        },
        {
          question: "What's the difference between RDAP and WHOIS?",
          answer:
            "RDAP is the modern replacement for WHOIS: it returns structured JSON over HTTPS instead of free-form text, which makes results consistent across registries. This tool prefers RDAP and only falls back to WHOIS when necessary.",
        },
        {
          question: "Can I look up who personally owns a domain?",
          answer:
            "Usually not. Registrant names and emails are redacted for privacy on most TLDs. You can still see the registrar, dates, statuses, and nameservers, which is enough for most technical investigations.",
        },
      ],
    },
    registrar: {
      seoTitle: "Registrar Checker — Find Where a Domain Is Registered",
      seoDescription:
        "Find out which registrar manages any domain in seconds, using normalized RDAP and WHOIS data. Free, no signup — useful for transfers and audits.",
      aboutTitle: "What this tool does",
      about:
        "This tool identifies the registrar currently responsible for a domain, when the registry exposes that information. It pulls from RDAP first with a WHOIS fallback and normalizes the answer, so you get the same clean result whether the domain is a .com, a ccTLD, or something more exotic.",
      whoForTitle: "Who it's for",
      whoFor:
        "IT admins, agencies managing client domains, and anyone untangling a domain portfolio spread across registrars accumulated over the years.",
      whenToUseTitle: "When to use it",
      whenToUse:
        "Check the registrar before starting a domain transfer, so you know where to request the auth code. It also helps when you inherit a project and nobody remembers where the domain lives, or when you're auditing which company accounts actually control your production domains.",
      faq: [
        {
          question: "Why is the registrar missing for some domains?",
          answer:
            "Some TLDs redact registrar information, expose it under non-standard fields, or temporarily block automated lookups. In those cases the lookup succeeds but the registrar field comes back empty.",
        },
        {
          question: "What's the difference between a registrar and a registry?",
          answer:
            "The registry operates the TLD itself (like Verisign for .com), while the registrar is the company you buy and manage the domain through (like Namecheap or Cloudflare). This tool reports the registrar.",
        },
        {
          question: "Will this show the reseller I actually bought from?",
          answer:
            "Not always. If you bought through a reseller or hosting company, registry data typically lists the upstream accredited registrar, not the reseller brand you interact with.",
        },
      ],
    },
    "domain-expiration": {
      seoTitle: "Domain Expiration Checker — See When a Domain Expires",
      seoDescription:
        "Check any domain's expiration date and the days left until renewal, from RDAP and WHOIS data. Free, no signup — catch a lapse before it hits you.",
      aboutTitle: "What this tool does",
      about:
        "This tool retrieves a domain's expiration date from RDAP and WHOIS data and calculates how many days remain until renewal. It gives you an independent signal, outside any registrar control panel, of how close a domain is to lapsing.",
      whoForTitle: "Who it's for",
      whoFor:
        "Founders and freelancers responsible for production domains, and domain investors watching for names that are about to drop.",
      whenToUseTitle: "When to use it",
      whenToUse:
        "Check it when you're not sure auto-renew is actually configured, or before a launch that depends on a domain someone else registered. It's also useful for periodically auditing client or company domains, since an expired domain takes down the site, email, and every service verified against it.",
      faq: [
        {
          question: "How accurate is the expiration date?",
          answer:
            "It comes straight from RDAP/WHOIS registry data, which can lag slightly behind a registrar's control panel after a renewal. Treat it as a reliable independent signal, not as your only source of truth.",
        },
        {
          question: "What happens when a domain actually expires?",
          answer:
            "Most TLDs go through a grace period and then a redemption period, during which the original owner can still recover the domain — often for an extra fee. After that, the domain may be auctioned or released for anyone to register.",
        },
        {
          question: "Can I get alerted before a domain expires?",
          answer:
            "Yes — that's what the Domain monitoring tool is for. Sign in, add the domains you care about, and Codetools emails you before they expire so you never rely on remembering to check.",
        },
      ],
    },
    "domain-monitoring": {
      seoTitle: "Domain Monitoring — Track Expiration & Get Email Alerts",
      seoDescription:
        "Track your important domains in one dashboard and get email alerts before they expire. Free Codetools account — add your domains in under a minute.",
      aboutTitle: "What this tool does",
      about:
        "Domain monitoring keeps a list of domains you care about, checks their expiration data via RDAP and WHOIS on a schedule, and emails you before a renewal deadline slips by. Instead of remembering to run manual checks, you get a single dashboard with the status of every domain you track.",
      whoForTitle: "Who it's for",
      whoFor:
        "Agencies and freelancers managing domains on behalf of clients, and teams whose production domains are scattered across registrars and personal accounts.",
      whenToUseTitle: "When to use it",
      whenToUse:
        "Add a domain right after registering it, so the renewal is covered from day one. It's especially valuable for client domains registered under accounts you don't control, and for legacy domains where nobody is sure whether auto-renew is on — the failure mode is your site and email going dark without warning.",
      faq: [
        {
          question: "Why does this tool require signing in?",
          answer:
            "Monitoring is tied to your account: your domain list and alert emails need somewhere to live. The lookup tools stay public — sign-in is only needed for the persistent watchlist.",
        },
        {
          question: "How often are my domains checked?",
          answer:
            "Codetools re-checks tracked domains on a recurring schedule and refreshes their expiration data from RDAP/WHOIS. You don't need to trigger anything manually after adding a domain.",
        },
        {
          question: "Will Codetools renew the domain for me?",
          answer:
            "No. Codetools is not a registrar — it alerts you in time so you can renew wherever the domain is registered. The renewal itself always happens at your registrar.",
        },
      ],
    },
  },
  pt: {
    "dns-lookup": {
      seoTitle: "Consulta DNS — Registros A, MX, TXT, NS e CNAME online",
      seoDescription:
        "Consulta DNS online e gratuita: veja registros A, AAAA, MX, TXT, NS, CNAME e SOA de qualquer domínio. Sem cadastro e com link compartilhável.",
      aboutTitle: "O que a ferramenta faz",
      about:
        "A ferramenta consulta os registros DNS públicos de um domínio e organiza tudo em uma tabela legível: A e AAAA (endereços IP), MX (roteamento de email), TXT (SPF, DKIM, DMARC e verificações), além de NS, CNAME e SOA. A consulta roda no backend do Codetools, então o resultado reflete o que os resolvers públicos realmente retornam, e não o cache da sua máquina.",
      whoForTitle: "Para quem é",
      whoFor:
        "Devs backend, SREs e engenheiros de suporte que precisam confirmar para onde um domínio resolve de verdade — sem depender de dig ou nslookup em cada máquina.",
      whenToUseTitle: "Quando usar",
      whenToUse:
        "Use quando estiver depurando entregabilidade de email e precisar conferir os registros TXT de SPF, DKIM ou DMARC, ou quando estiver migrando de provedor de DNS e quiser confirmar que os novos registros propagaram. Também ajuda quando a verificação de domínio de algum serviço insiste em falhar e você precisa ver o registro que está sendo servido de fato.",
      faq: [
        {
          question: "Por que o resultado é diferente do dig na minha máquina?",
          answer:
            "O resolver local pode estar servindo registros em cache. Esta consulta roda no backend do Codetools e reflete a resposta pública atual — mas TTLs e atrasos de propagação ainda podem causar diferenças temporárias entre resolvers.",
        },
        {
          question: "A ferramenta mostra todos os tipos de registro DNS?",
          answer:
            "Ela consulta os tipos mais comuns: A, AAAA, MX, TXT, NS, CNAME e SOA. Tipos menos usados, como SRV e CAA, ainda não estão incluídos.",
        },
        {
          question: "Dá para compartilhar o resultado com alguém do time?",
          answer:
            "Sim. O domínio faz parte da URL, então basta copiar o link da barra de endereço — quem abrir executa exatamente a mesma consulta na hora.",
        },
      ],
    },
    whois: {
      seoTitle: "Consulta WHOIS — Dados de registro via RDAP e WHOIS",
      seoDescription:
        "Consulta WHOIS gratuita com dados RDAP em primeiro lugar: registrar, datas de criação e expiração, status e nameservers de qualquer domínio. Sem cadastro.",
      aboutTitle: "O que a ferramenta faz",
      about:
        "A ferramenta busca os dados de registro de um domínio consultando primeiro o RDAP — o sucessor estruturado e padronizado do WHOIS — e caindo para o WHOIS clássico quando o registry não oferece suporte. A saída é normalizada: registrar, datas do ciclo de vida, status do domínio e nameservers sempre no mesmo formato, independente do TLD.",
      whoForTitle: "Para quem é",
      whoFor:
        "Investidores de domínio, analistas de segurança e indie hackers que precisam de dados de registro rápidos — seja para avaliar a compra de um domínio ou investigar um remetente suspeito.",
      whenToUseTitle: "Quando usar",
      whenToUse:
        "Consulte antes de comprar ou fazer uma oferta por um domínio, para ver quando foi registrado e quando expira. Também é útil ao triar um caso de phishing e querer saber há quanto tempo o domínio existe, ou quando um cliente pergunta quem administra o domínio dele hoje.",
      faq: [
        {
          question: "Por que faltam dados de WHOIS em alguns domínios?",
          answer:
            "Desde a GDPR, a maioria dos registries oculta dados pessoais de contato, e alguns TLDs omitem campos inteiros ou limitam consultas automatizadas. Dado ausente costuma refletir política do registry, não um problema com o domínio.",
        },
        {
          question: "Qual a diferença entre RDAP e WHOIS?",
          answer:
            "RDAP é o substituto moderno do WHOIS: retorna JSON estruturado via HTTPS em vez de texto livre, o que deixa os resultados consistentes entre registries. A ferramenta prefere RDAP e só usa WHOIS como fallback.",
        },
        {
          question: "Consigo descobrir quem é o dono pessoa física de um domínio?",
          answer:
            "Geralmente não. Nomes e emails de registrantes são ocultados por privacidade na maioria dos TLDs. Ainda assim, você vê registrar, datas, status e nameservers — o suficiente para a maioria das investigações técnicas.",
        },
      ],
    },
    registrar: {
      seoTitle: "Verificador de registrar — Onde um domínio está registrado",
      seoDescription:
        "Descubra em segundos qual registrar administra qualquer domínio, com dados RDAP e WHOIS normalizados. Grátis e sem cadastro — útil em transferências.",
      aboutTitle: "O que a ferramenta faz",
      about:
        "A ferramenta identifica o registrar atualmente responsável por um domínio, quando o registry expõe essa informação. Ela consulta RDAP primeiro, com fallback para WHOIS, e normaliza a resposta — você recebe o mesmo resultado limpo seja o domínio um .com, um .com.br ou algo mais exótico.",
      whoForTitle: "Para quem é",
      whoFor:
        "Admins de TI, agências que administram domínios de clientes e qualquer pessoa organizando um portfólio de domínios espalhado por registrars acumulados ao longo dos anos.",
      whenToUseTitle: "Quando usar",
      whenToUse:
        "Verifique o registrar antes de iniciar uma transferência de domínio, para saber onde pedir o código de autorização. Também ajuda quando você herda um projeto e ninguém lembra onde o domínio está registrado, ou ao auditar quais contas da empresa controlam de fato os domínios de produção.",
      faq: [
        {
          question: "Por que o registrar não aparece para alguns domínios?",
          answer:
            "Alguns TLDs ocultam a informação de registrar, publicam em campos fora do padrão ou bloqueiam consultas automatizadas temporariamente. Nesses casos a consulta funciona, mas o campo de registrar volta vazio.",
        },
        {
          question: "Qual a diferença entre registrar e registry?",
          answer:
            "O registry opera o TLD em si (como o Registro.br para .br), enquanto o registrar é a empresa onde você compra e gerencia o domínio. Esta ferramenta reporta o registrar.",
        },
        {
          question: "A ferramenta mostra o revendedor onde eu comprei?",
          answer:
            "Nem sempre. Se você comprou por um revendedor ou empresa de hospedagem, os dados do registry costumam listar o registrar credenciado acima dele, e não a marca com quem você fala no dia a dia.",
        },
      ],
    },
    "domain-expiration": {
      seoTitle: "Verificador de expiração — Quando um domínio expira",
      seoDescription:
        "Confira a data de expiração de qualquer domínio e quantos dias faltam para renovar, com dados RDAP e WHOIS. Grátis e sem cadastro — evite o vencimento.",
      aboutTitle: "O que a ferramenta faz",
      about:
        "A ferramenta busca a data de expiração de um domínio nos dados de RDAP e WHOIS e calcula quantos dias faltam para a renovação. É um sinal independente, fora de qualquer painel de registrar, de quão perto o domínio está de vencer.",
      whoForTitle: "Para quem é",
      whoFor:
        "Fundadores e freelancers responsáveis por domínios em produção, além de investidores de domínio de olho em nomes prestes a serem liberados.",
      whenToUseTitle: "Quando usar",
      whenToUse:
        "Consulte quando não tiver certeza de que a renovação automática está mesmo configurada, ou antes de um lançamento que depende de um domínio registrado por outra pessoa. Também vale como auditoria periódica de domínios de clientes ou da empresa — um domínio expirado derruba site, email e todos os serviços verificados nele.",
      faq: [
        {
          question: "A data de expiração é exata?",
          answer:
            "Ela vem direto dos dados de RDAP/WHOIS do registry, que podem demorar um pouco para refletir uma renovação feita no painel do registrar. Trate como um sinal independente confiável, não como única fonte de verdade.",
        },
        {
          question: "O que acontece quando um domínio expira de verdade?",
          answer:
            "A maioria dos TLDs passa por um período de graça e depois por um período de resgate, em que o dono original ainda pode recuperar o domínio — muitas vezes pagando taxa extra. Depois disso, o domínio pode ir a leilão ou ser liberado para registro.",
        },
        {
          question: "Dá para receber um aviso antes do domínio expirar?",
          answer:
            "Sim — é exatamente o papel do Monitoramento de domínios. Faça login, adicione os domínios importantes e o Codetools envia email antes da expiração, sem depender da sua memória.",
        },
      ],
    },
    "domain-monitoring": {
      seoTitle: "Monitoramento de domínios — Alertas de expiração por email",
      seoDescription:
        "Acompanhe seus domínios importantes em um painel único e receba alertas por email antes da expiração. Conta gratuita — configure em menos de um minuto.",
      aboutTitle: "O que a ferramenta faz",
      about:
        "O monitoramento mantém a lista de domínios que importam para você, verifica os dados de expiração via RDAP e WHOIS de forma recorrente e envia email antes que o prazo de renovação passe despercebido. Em vez de lembrar de checar manualmente, você tem um painel único com o status de cada domínio acompanhado.",
      whoForTitle: "Para quem é",
      whoFor:
        "Agências e freelancers que administram domínios de clientes, e times cujos domínios de produção estão espalhados entre registrars e contas pessoais.",
      whenToUseTitle: "Quando usar",
      whenToUse:
        "Adicione o domínio logo depois de registrá-lo, para a renovação já nascer coberta. É especialmente valioso para domínios de clientes registrados em contas que você não controla e para domínios antigos em que ninguém sabe se a renovação automática está ativa — o cenário de falha é site e email fora do ar sem aviso.",
      faq: [
        {
          question: "Por que essa ferramenta exige login?",
          answer:
            "O monitoramento é ligado à sua conta: a lista de domínios e os alertas por email precisam de um lugar para existir. As ferramentas de consulta continuam públicas — o login só é necessário para a lista persistente.",
        },
        {
          question: "Com que frequência meus domínios são verificados?",
          answer:
            "O Codetools reconsulta os domínios acompanhados em uma rotina recorrente e atualiza os dados de expiração a partir de RDAP/WHOIS. Depois de adicionar um domínio, você não precisa acionar nada manualmente.",
        },
        {
          question: "O Codetools renova o domínio por mim?",
          answer:
            "Não. O Codetools não é um registrar — ele avisa com antecedência para você renovar onde o domínio estiver registrado. A renovação em si sempre acontece no seu registrar.",
        },
      ],
    },
  },
};

export function getToolSeoContent(locale: Locale, slug: CatalogToolSlug): ToolSeoContent {
  return CONTENT[locale][slug];
}
