import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import importPlugin from "eslint-plugin-import";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,

  // Architectural boundaries (ADR-001 — Codetools — Arquitetura Híbrida).
  // Enforces dependency direction across hybrid layers.
  {
    plugins: { import: importPlugin },
    rules: {
      "import/no-restricted-paths": [
        "error",
        {
          zones: [
            // core/ é o núcleo: não pode importar de NADA da app
            {
              target: "./src/core",
              from: ["./src/infra", "./src/presentation", "./src/modules", "./src/app"],
              message:
                "core/ não pode importar de infra/, presentation/, modules/ ou app/. Use Ports (interfaces) e injete adapters.",
            },
            // shared/ é cross-cutting: só libs externas
            {
              target: "./src/shared",
              from: ["./src/core", "./src/infra", "./src/presentation", "./src/modules", "./src/app"],
              message:
                "shared/ não pode depender de nada interno. Mova o código compartilhado para core/ se ele tiver lógica de domínio.",
            },
            // infra/ implementa Ports — não conhece presentation/UI
            {
              target: "./src/infra",
              from: ["./src/presentation", "./src/modules", "./src/app"],
              message:
                "infra/ não pode importar de presentation/, modules/ ou app/. Adapters dependem só de core/ports e shared/.",
            },
            // presentation/ é UI compartilhada — não conhece infra/ direto, e não conhece módulos específicos
            {
              target: "./src/presentation",
              from: ["./src/infra", "./src/modules"],
              message:
                "presentation/ não pode importar diretamente de infra/ (use Server Components/Actions) nem de modules/<específico> (UI por-tool fica em modules/<nome>/ui/).",
            },
            // modules/ não importam um do outro — tudo via core/
            {
              target: "./src/modules",
              from: ["./src/app"],
              message:
                "modules/ não pode importar de app/ (rotas). Componha o módulo na rota, não o contrário.",
            },
          ],
          basePath: ".",
        },
      ],
    },
  },

  // Override default ignores of eslint-config-next.
  globalIgnores([
    ".next/**",
    ".next-*/**",
    "test-results/**",
    "playwright-report/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // CI: o bun-ci coloca o cache em $CI_PROJECT_DIR/.bun-cache/ e ele entra
    // no work tree; sem isto o eslint varre dependências compiladas e quebra.
    ".bun-cache/**",
    "node_modules/**",
  ]),
]);

export default eslintConfig;
