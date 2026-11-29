import { createElement } from "react";
import { SESSION_EXPIRED_MESSAGE } from "../../shared/api/client-fetch.ts";

export function SessionExpiredMessage() {
  return createElement("p", { role: "alert", className: "ui-feedback ui-feedback--error" },
    createElement("a", { href: "/login", className: "underline" }, SESSION_EXPIRED_MESSAGE));
}
