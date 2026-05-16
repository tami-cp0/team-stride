import { db } from './src/db';
import { listings } from './src/db/schema';
import { eq } from 'drizzle-orm';

async function main() {
  const [listing] = await db
    .select()
    .from(listings)
    .where(eq(listings.id, 'e3479283-a41a-4a4c-8106-fd5566708646'));
  
  console.log(JSON.stringify(listing));
  process.exit(0);
}

main();
