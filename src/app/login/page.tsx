import { SignInForm } from "../../components/auth/sign-in-form";

export default function LoginPage() {
  return (
    <main className="login-page">
      <section className="login-introduction" aria-labelledby="login-introduction-heading">
        <p className="ui-eyebrow">University hostel coordination</p>
        <div>
          <h2 id="login-introduction-heading">Hostel life,<br />well organized.</h2>
          <p className="login-introduction-copy">A shared workspace for your daily routines, responsibilities and everyday hostel requests.</p>
        </div>
        <div className="login-introduction-footer">
          <span className="brand-mark" aria-hidden="true">H</span>
          <p>For students and the people<br />who keep hostel life running.</p>
        </div>
      </section>
      <section className="login-form-region" aria-labelledby="sign-in-heading">
        <div className="login-form-content">
          <p className="ui-eyebrow">Your hostel account</p>
          <h1 id="sign-in-heading">Sign in</h1>
          <p className="login-form-description">Welcome back. Enter your account details to continue.</p>
          <SignInForm />
          <p className="login-account-note">Accounts are provided by your hostel administrator.</p>
        </div>
      </section>
    </main>
  );
}
