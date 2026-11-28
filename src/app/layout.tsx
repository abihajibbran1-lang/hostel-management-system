import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { AUTH_COOKIE_NAME } from "../business/modules/auth/auth-cookie";
import { JwtService } from "../business/modules/auth/jwt-service";
import { isLostFoundWarden } from "../business/modules/lost-found/claim-contract";
import { SignOutButton } from "../components/auth/sign-out-button";
import { AppShell, ShellLink } from "../components/layout/app-shell";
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
        {role ? (
          <AppShell
            roleLabel={{ STUDENT: "Student", WARDEN: "Warden", KITCHEN_STAFF: "Kitchen Staff", MANAGER: "Hostel Manager" }[role]}
            signOut={<SignOutButton />}
            navigation={
              <nav aria-label="Main navigation" className="shell-navigation">
                <div className="shell-nav-group">
                  <p className="shell-group-label">Workspace</p>
                  <ShellLink href="/">Overview</ShellLink>
                  {role === "STUDENT" && <ShellLink href="/schedule">My Schedule</ShellLink>}
                  {(role === "STUDENT" || role === "WARDEN" || role === "MANAGER") && <ShellLink href="/responsibilities">Shared Responsibilities</ShellLink>}
                  {role === "WARDEN" && <ShellLink href="/warden/responsibility-assistance">Warden Assistance</ShellLink>}
                </div>
                {(role === "STUDENT" || role === "WARDEN" || role === "MANAGER") && (
                  <div className="shell-nav-group">
                    <p className="shell-group-label">Hostel services</p>
                    {role === "STUDENT" && <ShellLink href="/complaints">My Complaints</ShellLink>}
                    {role === "STUDENT" && <ShellLink href="/laundry">Laundry</ShellLink>}
                    {role === "STUDENT" && <ShellLink href="/lost-found">Lost &amp; Found</ShellLink>}
                    {role === "WARDEN" && <ShellLink href="/warden/complaints">Complaint Queue</ShellLink>}
                    {identity?.role === "WARDEN" && isLostFoundWarden(identity.userId) && <ShellLink href="/warden/lost-found">Lost &amp; Found claims</ShellLink>}
                    {role === "MANAGER" && <ShellLink href="/manager/complaints">Escalated complaints</ShellLink>}
                    {(role === "WARDEN" || role === "MANAGER") && <ShellLink href="/room-management">Room Management</ShellLink>}
                  </div>
                )}
                <div className="shell-nav-group">
                  <p className="shell-group-label">Meals</p>
                  {role === "STUDENT" && <ShellLink href="/meals/menu">Meal menu</ShellLink>}
                  {role === "STUDENT" && <ShellLink href="/meals/arrangements">My meal arrangements</ShellLink>}
                  {role === "WARDEN" && <ShellLink href="/warden/meal-arrangements">Meal audit and approvals</ShellLink>}
                  {role === "WARDEN" && <ShellLink href="/warden/portion-logs">Meal portion audits</ShellLink>}
                  {role === "KITCHEN_STAFF" && <ShellLink href="/kitchen/menus">Manage weekly menu</ShellLink>}
                  {role === "KITCHEN_STAFF" && <ShellLink href="/kitchen/meal-arrangements">Meal arrangements</ShellLink>}
                  {role === "KITCHEN_STAFF" && <ShellLink href="/kitchen/portion-logs">Meal portion logs</ShellLink>}
                  {role === "MANAGER" && <ShellLink href="/manager/meal-collection-windows">Meal collection hours</ShellLink>}
                </div>
              </nav>
            }
          >
            {children}
          </AppShell>
        ) : (
          <>
            <header className="public-header">
              <Link href="/" className="shell-brand">
                <span className="brand-mark" aria-hidden="true">H</span>
                <span>Hostel Management System</span>
              </Link>
              <nav aria-label="Main navigation">
                <Link href="/login" className="public-sign-in">Sign in <span aria-hidden="true">↗</span></Link>
              </nav>
            </header>
            {children}
          </>
        )}
      </body>
    </html>
  );
}
