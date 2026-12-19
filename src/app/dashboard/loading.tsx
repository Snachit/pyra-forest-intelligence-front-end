import { Mark } from "@/components/hud/hud";

/** Shown inside the dashboard shell while a page segment loads. */
export default function Loading() {
  return (
    <div className="page-loader" role="status">
      <Mark size={40} />
      <span className="page-loader-line" aria-hidden="true" />
      <span className="sr-only">Loading</span>
    </div>
  );
}
