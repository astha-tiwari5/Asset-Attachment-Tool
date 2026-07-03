import { Link, useLocation } from "wouter";
import { Building2, Bell, LayoutDashboard, LogOut, Loader2 } from "lucide-react";
import { useGetMe } from "@workspace/api-client-react";
import { clearToken } from "@/lib/auth";
import { Button } from "@/components/ui/button";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  const { data: user, isLoading } = useGetMe({
    query: {
      retry: false,
      onError: (err) => {
        if (err?.status === 401) {
          clearToken();
          setLocation("/login");
        }
      }
    }
  });

  const handleLogout = () => {
    clearToken();
    setLocation("/login");
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) return null;

  const isAdmin = user.role === "admin";
  
  const navItems = isAdmin ? [
    { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
    { label: "Notices", href: "/admin/notices", icon: Bell },
  ] : [
    { label: "Dashboard", href: "/resident/dashboard", icon: LayoutDashboard },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      <aside className="w-full md:w-64 bg-white border-r border-slate-200 flex-shrink-0">
        <div className="h-16 flex items-center px-6 border-b border-slate-200">
          <Building2 className="h-6 w-6 text-primary mr-2" />
          <span className="font-semibold text-lg text-primary tracking-tight">SMT Portal</span>
        </div>
        
        <nav className="p-4 space-y-1">
          {navItems.map((item) => (
            <Link key={item.href} href={item.href}>
              <div className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                location === item.href 
                  ? "bg-slate-100 text-primary" 
                  : "text-slate-600 hover:text-primary hover:bg-slate-50"
              }`}>
                <item.icon className="h-4 w-4" />
                {item.label}
              </div>
            </Link>
          ))}
        </nav>
        
        <div className="p-4 border-t border-slate-200 mt-auto md:absolute md:bottom-0 md:w-64">
          <div className="flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-sm font-medium text-slate-900">{user.name}</span>
              <span className="text-xs text-slate-500 capitalize">{user.role}</span>
            </div>
            <Button variant="ghost" size="icon" onClick={handleLogout} title="Log out">
              <LogOut className="h-4 w-4 text-slate-500 hover:text-red-600" />
            </Button>
          </div>
        </div>
      </aside>
      
      <main className="flex-1 overflow-auto">
        {children}
      </main>
    </div>
  );
}
