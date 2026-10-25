import nextEnv from "@next/env";
nextEnv.loadEnvConfig(process.cwd());
const { cleanup } = await import("../src/lib/media");
console.log("Removed orphaned assets:", await cleanup(process.env.OWNER_ID!));
process.exit(0);
