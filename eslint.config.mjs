import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

// Same rules as the old .eslintrc.json ("extends": "next/core-web-vitals").
const eslintConfig = [
  { ignores: [".next/**", "node_modules/**", "out/**", "public/**", "next-env.d.ts"] },
  ...compat.extends("next/core-web-vitals"),
];

export default eslintConfig;
