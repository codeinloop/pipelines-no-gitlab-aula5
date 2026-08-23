import { NextResponse, type NextRequest } from "next/server";

import { ServiceUnavailableError } from "@/core/domain/errors";
import { toToolDTO, type ToolDTO } from "@/core/domain/tool";
import { getToolRepo } from "@/infra/db/tool-repo.stub";
import { DEFAULT_LOCALE, isLocale, type Locale } from "@/shared/types/locale";

type ErrorResponse = {
  error: string;
  message: string;
  details: object | null;
};

type ToolListResponse = {
  tools: ToolDTO[];
};

const CACHE_HEADERS = {
  "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
} as const;

export async function GET(request: NextRequest): Promise<NextResponse<ToolListResponse | ErrorResponse>> {
  const localeParam = request.nextUrl.searchParams.get("locale");

  let locale: Locale;
  if (localeParam === null) {
    locale = resolveLocaleFromAcceptLanguage(request.headers.get("accept-language"));
  } else if (isLocale(localeParam)) {
    locale = localeParam;
  } else {
    return NextResponse.json<ErrorResponse>(
      {
        error: "validation_error",
        message: `query "locale" must be one of: pt, en`,
        details: { invalidParams: [{ field: "locale", reason: "unsupported value" }] },
      },
      {
        status: 400,
        headers: { Vary: "Accept-Language" },
      }
    );
  }

  try {
    const tools = await getToolRepo().listEnabled();
    const dtos = tools.map((tool) => toToolDTO(tool, locale));

    return NextResponse.json<ToolListResponse>(
      { tools: dtos },
      {
        status: 200,
        headers: {
          ...CACHE_HEADERS,
          ...(localeParam === null ? { Vary: "Accept-Language" } : {}),
        },
      }
    );
  } catch (error) {
    if (error instanceof ServiceUnavailableError) {
      return NextResponse.json<ErrorResponse>(
        {
          error: "service_unavailable",
          message: "Could not load the tool catalog",
          details: null,
        },
        { status: 503 }
      );
    }
    throw error;
  }
}

function resolveLocaleFromAcceptLanguage(header: string | null): Locale {
  if (!header) return DEFAULT_LOCALE;
  // Cheap parse: take the first language tag's primary subtag.
  const primary = header.split(",")[0]?.trim().split("-")[0]?.toLowerCase();
  return primary && isLocale(primary) ? primary : DEFAULT_LOCALE;
}
