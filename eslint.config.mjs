import { defineConfig, globalIgnores } from "eslint/config";
import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";
// Authentication transitions intentionally reload the document to clear private UI state.
export default defineConfig([
  ...next,
  ...ts,
  globalIgnores([".next/**", ".next-e2e/**", "next-env.d.ts"]),
  {
    rules: {
      "@next/next/no-img-element": "off",
      "react-hooks/set-state-in-effect": "off",
      "@next/next/no-location-assign-relative-destination": "off",
    },
  },
]);
