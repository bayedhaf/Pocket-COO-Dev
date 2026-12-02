import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  prettier,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  {
    // Shop isolation: only the db layer, cross-shop "system" queries and tests may use
    // the unscoped Prisma client. Everything else goes through scopedDb(shopId).
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/server/db/**", "src/server/system/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@/server/db/client",
              message:
                "Use scopedDb(shopId) from @/server/db/scoped, or a function in src/server/system.",
            },
          ],
          patterns: [{ group: ["**/db/client"], message: "Use scopedDb(shopId)." }],
        },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "src/generated/**",
    "playwright-report/**",
    "test-results/**",
    "coverage/**",
  ]),
]);

export default eslintConfig;
