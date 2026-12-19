/**
 * The app's button, as a link or a <button>.
 *
 * primary → solid fire red, arrow in a darker disc (shown by default)
 * ghost   → outlined in forest green (no arrow unless asked)
 *
 * Hover is deliberately calm: a colour shift and a small arrow nudge (globals.css, .ignite).
 */
import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from "react";
import { Icon } from "./icon";

type Common = {
  variant?: "primary" | "ghost";
  arrow?: boolean;
  block?: boolean;
  children: ReactNode;
};
type AsLink = Common & { href: string } & Omit<ComponentProps<typeof Link>, "href" | "className" | "children">;
type AsButton = Common & { href?: undefined } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children">;

export function IgniteButton(props: AsLink | AsButton) {
  const { variant = "primary", arrow = variant === "primary", block = false, children, ...rest } = props;
  const className = ["ignite", `ignite-${variant}`, arrow ? "ignite-has-arrow" : "", block ? "ignite-block" : ""].filter(Boolean).join(" ");
  const inner = (
    <>
      <span className="ignite-label">{children}</span>
      {arrow && (
        <span className="ignite-arrow" aria-hidden="true">
          <Icon name="arrow" size={16} />
        </span>
      )}
    </>
  );

  if (typeof rest.href === "string") {
    return (
      <Link {...(rest as Omit<AsLink, keyof Common>)} className={className}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" {...(rest as Omit<AsButton, keyof Common>)} className={className}>
      {inner}
    </button>
  );
}
