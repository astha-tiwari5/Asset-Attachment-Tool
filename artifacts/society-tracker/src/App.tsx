import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { initAuth } from "@/lib/auth";
import { AppLayout } from "@/components/layout";
import { useGetMe } from "@workspace/api-client-react";

import Login from "@/pages/login";
import Register from "@/pages/register";
import ResidentDashboard from "@/pages/resident/dashboard";
import AdminDashboard from "@/pages/admin/dashboard";
import AdminNotices from "@/pages/admin/notices";

// Initialize the API client to use the token from localStorage
initAuth();

const queryClient = new QueryClient();

function HomeRedirect() {
  const [, setLocation] = useLocation();
  const { data: user, isLoading, isError } = useGetMe({
    query: { retry: false }
  });

  useEffect(() => {
    if (isLoading) return;
    if (isError || !user) {
      setLocation("/login");
    } else if (user.role === "admin") {
      setLocation("/admin/dashboard");
    } else {
      setLocation("/resident/dashboard");
    }
  }, [isLoading, isError, user, setLocation]);

  return null;
}

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />
      
      <Route path="/">
        <HomeRedirect />
      </Route>
      
      <Route path="/resident/dashboard">
        <AppLayout><ResidentDashboard /></AppLayout>
      </Route>
      
      <Route path="/admin/dashboard">
        <AppLayout><AdminDashboard /></AppLayout>
      </Route>
      
      <Route path="/admin/notices">
        <AppLayout><AdminNotices /></AppLayout>
      </Route>

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;


