import { db } from './src/db';
import { listings, businessProfiles } from './src/db/schema';
import { eq } from 'drizzle-orm';

async function main() {
  const results = await db
    .select({ 
      listingId: listings.id, 
      status: listings.status, 
      userId: businessProfiles.userId 
    })
    .from(listings)
    .innerJoin(businessProfiles, eq(listings.businessId, businessProfiles.id))
    .where(eq(listings.totalReturnAmount, 13000000));
  
  console.log(JSON.stringify(results));
  process.exit(0);
}

main();
