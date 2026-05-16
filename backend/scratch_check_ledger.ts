import { db } from './src/db';
import { internalLedgerEntries } from './src/db/schema';
import { inArray } from 'drizzle-orm';

async function main() {
  const userIds = [
    "c85567c6-31e5-4907-8592-8775ca3a0b2d",
    "7133604c-6f2b-49e6-a268-e10934dcec9b",
    "1a9cc407-8038-4041-9e32-ccfa824fb116",
    "499e0179-1513-4ce6-a13b-da2240c8aae0",
    "640d9d04-9143-4f0c-b7c9-db484a67e043"
  ];
  const entries = await db
    .select({ userId: internalLedgerEntries.userId, amount: internalLedgerEntries.amount })
    .from(internalLedgerEntries)
    .where(inArray(internalLedgerEntries.userId, userIds));

  console.log(JSON.stringify(entries));
  process.exit(0);
}

main();
