import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { verifyActiveIdentity } from "../../../business/modules/auth/active-authentication";
import { AUTH_COOKIE_NAME } from "../../../business/modules/auth/auth-cookie";
import { isLostFoundWarden } from "../../../business/modules/lost-found/claim-contract";
import { ClaimList } from "../../../components/lost-found/claim-list";

export default async function LostFoundWardenPage() {
  const identity = await verifyActiveIdentity((await cookies()).get(AUTH_COOKIE_NAME)?.value);
  if (!identity) redirect("/login");
  if (identity.role !== "WARDEN" || !isLostFoundWarden(identity.userId)) notFound();

  return (
    <main className="mx-auto max-w-4xl p-6">
      <ClaimList warden />
    </main>
  );
}
