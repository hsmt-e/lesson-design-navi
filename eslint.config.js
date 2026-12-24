import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";
import prettier from "eslint-config-prettier";

export default tseslint.config(
  { ignores: ["**/dist/**", "**/node_modules/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
      parserOptions: { tsconfigRootDir: import.meta.dirname },
    },
  },
  {
    // 画面から API を呼ぶ窓口は、lib/api.ts だけにする
    files: ["apps/web/src/**/*.{ts,tsx}"],
    ignores: ["apps/web/src/lib/api.ts", "apps/web/src/**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-globals": [
        "error",
        { name: "fetch", message: "lib/api.ts の api() を使う" },
      ],
      "no-restricted-properties": [
        "error",
        { object: "window", property: "fetch", message: "api() を使う" },
        { object: "globalThis", property: "fetch", message: "api() を使う" },
        { object: "self", property: "fetch", message: "api() を使う" },
      ],
    },
  },
  prettier,
);
