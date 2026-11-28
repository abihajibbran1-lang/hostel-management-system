import { createLostFoundService } from "../src/business/modules/lost-found/lost-found-service.ts";
import { prisma } from "../src/data/database/prisma.ts";

try {
  const { failed } = await createLostFoundService().retryCleanup();
  console.log(failed ? `${failed} upload cleanup attempts failed. Retry when Storage is available.` : "Eligible upload cleanup finished.");
  process.exitCode = failed ? 1 : 0;
} catch {
  console.error("Upload cleanup could not start. Check server-side database and Storage configuration.");
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
