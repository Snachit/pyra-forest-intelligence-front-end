"use client";

/**
 * "Ignite" buttons.
 *
 * primary → a dark pill with a fire edge; a glow follows the cursor inside it,
 *           the button leans toward the cursor, embers rise and the arrow
 *           slides through its chip on hover.
 * ghost   → a glass pill whose green edge lights up around the cursor.
 *
 * This component only tracks the pointer: it writes --x / --y (cursor
 * position inside the button) and --mx / --my (magnetic offset). Every visual
 * lives in globals.css (.ignite). Motion is skipped for touch and for
 * prefers-reduced-motion.
 */
import Link from "next/link";
import { useRef, type ButtonHTMLAttributes, type ComponentProps, type PointerEvent, type ReactNode } from "react";
import { Icon } from "./icon";

type Common = {
  variant?: "primary" | "ghost";
  /** Show the arrow chip (primary) or a trailing arrow (ghost). */
  arrow?: boolean;
  block?: boolean;
  children: ReactNode;
};
type AsLink = Common & { href: string } & Omit<ComponentProps<typeof Link>, "href" | "className" | "children">;
type AsButton = Common & { href?: undefined } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children">;

const PULL_X = 6;
const PULL_Y = 4;

function canAnimate() {
  return window.matchMedia("(pointer: fine)").matches && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function useIgnite() {
  const frame = useRef(0);

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    if (!canAnimate()) return;
    const el = event.currentTarget;
    const rect = el.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      el.style.setProperty("--x", `${x}px`);
      el.style.setProperty("--y", `${y}px`);
      el.style.setProperty("--mx", `${((x / rect.width) * 2 - 1) * PULL_X}px`);
      el.style.setProperty("--my", `${((y / rect.height) * 2 - 1) * PULL_Y}px`);
    });
  };

  const onPointerLeave = (event: PointerEvent<HTMLElement>) => {
    cancelAnimationFrame(frame.current);
    const el = event.currentTarget;
    el.style.setProperty("--mx", "0px");
    el.style.setProperty("--my", "0px");
  };

  return { onPointerMove, onPointerLeave };
}

function Inner({ variant, arrow, children }: Pick<Common, "variant" | "arrow" | "children">) {
  return (
    <>
      <span className="ignite-glow" aria-hidden="true" />
      {variant === "primary" && (
        <span className="ignite-embers" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>
      )}
      <span className="ignite-label">{children}</span>
      {arrow &&
        (variant === "primary" ? (
          <span className="ignite-chip" aria-hidden="true">
            <Icon name="arrow" size={16} />
            <Icon name="arrow" size={16} />
          </span>
        ) : (
          <span className="ignite-trail" aria-hidden="true">
            <Icon name="arrow" size={16} />
          </span>
        ))}
    </>
  );
}

export function IgniteButton(props: AsLink | AsButton) {
  const { onPointerMove, onPointerLeave } = useIgnite();
  const { variant = "primary", arrow = variant === "primary", block = false, children, ...rest } = props;
  const className = ["ignite", `ignite-${variant}`, arrow ? "ignite-has-arrow" : "", block ? "ignite-block" : ""].filter(Boolean).join(" ");
  const handlers = { onPointerMove, onPointerLeave };

  if ("href" in rest && typeof rest.href === "string") {
    const linkProps = rest as Omit<AsLink, keyof Common>;
    return (
      <Link {...linkProps} className={className} {...handlers}>
        <Inner variant={variant} arrow={arrow}>
          {children}
        </Inner>
      </Link>
    );
  }
  const buttonProps = rest as Omit<AsButton, keyof Common>;
  return (
    <button type="button" {...buttonProps} className={className} {...handlers}>
      <Inner variant={variant} arrow={arrow}>
        {children}
      </Inner>
    </button>
  );
}
