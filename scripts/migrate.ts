import nextEnv from "@next/env";
nextEnv.loadEnvConfig(process.cwd());
const { migrate } = await import("../src/lib/db");
await migrate();
console.log("Database migration complete.");
process.exit(0);
