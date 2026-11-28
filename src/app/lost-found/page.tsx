import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { AUTH_COOKIE_NAME } from "../../business/modules/auth/auth-cookie";
import { JwtService } from "../../business/modules/auth/jwt-service";
import { utcToKarachiDateTime } from "../../business/modules/schedules/personal-schedule-time";
import { LostFound } from "../../components/lost-found/lost-found";

export default async function LostFoundPage() {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  const identity = token ? await new JwtService().verify(token) : null;
  if (!identity) redirect("/login");
  if (identity.role !== "STUDENT") notFound();

  return <LostFound today={utcToKarachiDateTime(new Date()).slice(0, 10)} />;
}
