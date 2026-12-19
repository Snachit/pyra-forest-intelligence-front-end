import { Sidebar } from "@/components/dashboard/shell";

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <div className="dash">
      <Sidebar />
      <main className="dash-main" id="main">
        {children}
      </main>
    </div>
  );
}
