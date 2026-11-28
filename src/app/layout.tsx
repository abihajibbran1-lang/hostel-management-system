import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { AUTH_COOKIE_NAME } from "../business/modules/auth/auth-cookie";
import { JwtService } from "../business/modules/auth/jwt-service";
import { isLostFoundWarden } from "../business/modules/lost-found/claim-contract";
import { SignOutButton } from "../components/auth/sign-out-button";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hostel Management System",
  description: "University hostel coordination system",
};

async function getMenuIdentity() {
  const token = (await cookies()).get(AUTH_COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    return await new JwtService().verify(token);
  } catch {
    return null;
  }
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Navigation is a convenience. API middleware still checks account status and permissions.
  const identity = await getMenuIdentity();
  const role = identity?.role;
  return (
    <html lang="en">
      <body>
        <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-4 border-b border-slate-200 px-6 py-4 text-sm">
          <Link href="/" className="font-semibold">Hostel Management System</Link>
          {role === "STUDENT" && (
            <>
              <Link href="/schedule">My Schedule</Link>
              <Link href="/laundry">Laundry</Link>
              <Link href="/lost-found">Lost &amp; Found</Link>
              <Link href="/complaints">My Complaints</Link>
              <Link href="/meals/arrangements">My meal arrangements</Link>
            </>
          )}
          {identity?.role === "WARDEN" && isLostFoundWarden(identity.userId) && <Link href="/warden/lost-found">Lost &amp; Found claims</Link>}
          {role === "WARDEN" && <Link href="/warden/complaints">Complaint Queue</Link>}
          {role === "WARDEN" && <Link href="/warden/meal-arrangements">Meal audit and approvals</Link>}
          {role === "WARDEN" && <Link href="/warden/portion-logs">Meal portion audits</Link>}
          {role === "STUDENT" && <Link href="/meals/menu">Meal menu</Link>}
          {role === "KITCHEN_STAFF" && <Link href="/kitchen/menus">Manage weekly menu</Link>}
          {role === "KITCHEN_STAFF" && <Link href="/kitchen/meal-arrangements">Meal arrangements</Link>}
          {role === "KITCHEN_STAFF" && <Link href="/kitchen/portion-logs">Meal portion logs</Link>}
          {role === "MANAGER" && <Link href="/manager/complaints">Escalated complaints</Link>}
          {role === "MANAGER" && <Link href="/manager/meal-collection-windows">Meal collection hours</Link>}
          {(role === "STUDENT" || role === "WARDEN" || role === "MANAGER") && <Link href="/responsibilities">Shared Responsibilities</Link>}
          {role === "WARDEN" && <Link href="/warden/responsibility-assistance">Warden Assistance</Link>}
          {(role === "WARDEN" || role === "MANAGER") && <Link href="/room-management">Room Management</Link>}
          {role && <Link href="/notifications">Notifications</Link>}
          {role ? <SignOutButton /> : <Link href="/login">Sign in</Link>}
        </nav>
        {children}
      </body>
    </html>
  );
}
