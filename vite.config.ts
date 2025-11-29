import { defineConfig } from "vite";
import path from "path";
import { componentTagger } from "lovable-tagger";

async function loadReactPlugin() {
  try {
    const swcReact = (await import("@vitejs/plugin-react-swc")).default;
    return swcReact();
  } catch (error) {
    console.warn(
      "Failed to load @vitejs/plugin-react-swc, falling back to @vitejs/plugin-react. Error:",
      error,
    );
    const babelReact = (await import("@vitejs/plugin-react")).default;
    return babelReact();
  }
}

const fixCommonJSImports = () => ({
  name: "fix-commonjs-imports",
  transform(code: string, id: string) {
    if (id.includes("@zama-fhe/relayer-sdk/lib/web.js")) {
      let patched = code.replace(
        /import\s+(\w+)\s+from\s+["']keccak["']/g,
        "import * as $1Module from 'keccak'; const $1 = $1Module.default || $1Module",
      );

      patched = patched.replace(
        /import\s+(\w+)\s+from\s+["']fetch-retry["']/g,
        "import * as $1Module from 'fetch-retry'; const $1 = $1Module.default || $1Module",
      );

      return { code: patched, map: null };
    }

    return null;
  },
});

// https://vitejs.dev/config/
export default defineConfig(async ({ mode }) => {
  const reactPlugin = await loadReactPlugin();

  return {
    server: {
      host: "::",
      port: 8080,
    },
    plugins: [reactPlugin, fixCommonJSImports(), mode === "development" && componentTagger()].filter(
      Boolean,
    ),
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    define: {
      global: "globalThis",
    },
    optimizeDeps: {
      exclude: ["@zama-fhe/relayer-sdk"],
      include: ["keccak", "fetch-retry"],
      esbuildOptions: {
        target: "esnext",
        define: {
          global: "globalThis",
        },
      },
    },
    build: {
      target: "esnext",
      commonjsOptions: {
        include: [/keccak/, /fetch-retry/, /node_modules/],
        transformMixedEsModules: true,
      },
    },
  };
});
