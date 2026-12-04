import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";

const connection = new IORedis(process.env.REDIS_URL ?? "redis://localhost:6379", { maxRetriesPerRequest: null });
export const foundationQueue = new Queue("foundation-example", { connection });
const worker = new Worker("foundation-example", async (job) => {
  // Placeholder demonstrates an independently running worker. No payroll is executed.
  console.info(`Foundation job ${job.id ?? "(no id)"}: ${String(job.data.message ?? "ready")}`);
  return { accepted: true };
}, { connection });

worker.on("failed", (job, error) => console.error(`Job ${job?.id ?? "unknown"} failed`, error));
console.info("Filinexa worker is listening for foundation-example jobs.");
const shutdown = async () => { await worker.close(); await foundationQueue.close(); await connection.quit(); process.exit(0); };
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
