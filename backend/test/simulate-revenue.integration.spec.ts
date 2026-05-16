import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import { BusinessService } from '../src/core/business/business.service';
import { SquadService } from '../src/core/squad/squad.service';
import { SweepService } from '../src/core/sweep/sweep.service';
import { LedgerService } from '../src/core/ledger/ledger.service';
import { db } from '../src/db';
import { users } from '../src/db/schema';
import { eq } from 'drizzle-orm';
import 'dotenv/config';

describe('Revenue Simulation Full Cycle (Non-Mocked)', () => {
  let businessService: BusinessService;
  let squadService: SquadService;
  let sweepService: SweepService;
  let ledgerService: LedgerService;
  let moduleFixture: TestingModule;

  // Use the verified business user
  const TEST_USER_ID = 'c85567c6-31e5-4907-8592-8775ca3a0b2d';

  beforeAll(async () => {
    moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    businessService = moduleFixture.get<BusinessService>(BusinessService);
    squadService = moduleFixture.get<SquadService>(SquadService);
    sweepService = moduleFixture.get<SweepService>(SweepService);
    ledgerService = moduleFixture.get<LedgerService>(LedgerService);
  });

  afterAll(async () => {
    await moduleFixture.close();
  });

  it('should complete the full cycle: simulation -> squad confirmation -> ledger credit', async () => {
    // 1. Get current state
    const initialBalance = await ledgerService.getAvailableBalance(TEST_USER_ID);
    const [user] = await db.select().from(users).where(eq(users.id, TEST_USER_ID));
    const va = user.squadVirtualAccountNumber!;
    const testAmount = 500.00; // Naira

    console.log(`--- Starting Full Cycle Test ---`);
    console.log(`User: ${user.fullName} (${TEST_USER_ID})`);
    console.log(`VA: ${va}`);
    console.log(`Initial Balance: ₦${(initialBalance / 100).toLocaleString()}`);

    try {
      // 2. Trigger Real Squad Simulation
      console.log(`1. Triggering simulation for ₦${testAmount}...`);
      await squadService.simulatePayment(va, testAmount);
      
      // 3. Poll Squad for the transaction (Confirmation from Provider)
      console.log(`2. Polling Squad API for transaction confirmation...`);
      let transaction = null;
      for (let i = 0; i < 5; i++) {
        await new Promise(r => setTimeout(r, 2000)); // Wait for Squad to process
        const txs = await squadService.getCustomerTransactions(TEST_USER_ID);
        // Find the most recent transaction for this VA with the expected amount
        // Note: txs might contain previous tests, so we look for recent ones.
        transaction = txs.find(t => 
          t.virtualAccountNumber === va && 
          t.principalAmount === (testAmount * 100)
        );
        if (transaction) break;
      }

      if (!transaction) {
        throw new Error("Squad simulation success, but transaction was not found in Squad's ledger after 10s.");
      }
      console.log(`   Transaction Confirmed on Squad: ${transaction.transactionReference}`);

      // 4. Manually trigger the Webhook Handler (Simulating the Webhook Arrival)
      console.log(`3. Manually triggering webhook processing for ref: ${transaction.transactionReference}...`);
      await sweepService.handleSquadWebhook({
        event: 'charge_successful',
        channel: 'virtual-account',
        data: {
          virtual_account_number: va,
          transaction_reference: transaction.transactionReference,
          principal_amount: testAmount,
          settled_amount: testAmount,
          transaction_indicator: 'C'
        }
      });

      // 5. Verify Ledger Impact
      const finalBalance = await ledgerService.getAvailableBalance(TEST_USER_ID);
      console.log(`4. Verifying Ledger: Initial ₦${(initialBalance/100).toLocaleString()} -> Final ₦${(finalBalance/100).toLocaleString()}`);
      
      if (finalBalance <= initialBalance) {
        throw new Error(`Ledger not updated! Balance remained at ₦${(finalBalance/100).toLocaleString()}`);
      }

      console.log('--- FULL CYCLE SUCCESSFUL ---');

    } catch (error: any) {
      console.error('--- CYCLE FAILED ---', error.message);
      if (error.response) {
         console.error('Squad Response Error:', JSON.stringify(error.response, null, 2));
      }
      throw error;
    }
  }, 40000); // 40s timeout for polling and waiting
});
