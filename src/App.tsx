import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { useIsMobile } from "./hooks/use-mobile";
import Navbar from "./components/Navbar";
import { BottomTabBar } from "./components/BottomTabBar";
import { PageTransition } from "./components/PageTransition";
import { InstallPrompt } from "./components/InstallPrompt";
import { UpdateToast } from "./components/UpdateToast";
import Landing from "./pages/Landing";
import Auth from "./pages/Auth";
import Listings from "./pages/Listings";
import ListingDetail from "./pages/ListingDetail";
import CreateListing from "./pages/CreateListing";
import EditListing from "./pages/EditListing";
import Dashboard from "./pages/Dashboard";
import Profile from "./pages/Profile";
import IntroVideo from "./pages/IntroVideo";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const wrap = (node: JSX.Element) => <PageTransition>{node}</PageTransition>;

const AppContent = () => {
  const location = useLocation();
  const isMobile = useIsMobile();
  const { user } = useAuth();
  const isIntroPage = location.pathname === "/intro";

  // Hide the top navbar on mobile when the user is signed in — the bottom tab
  // bar takes over. Keep it on desktop and on auth/landing for everyone.
  const hideTopNav = isIntroPage || (isMobile && !!user);

  return (
    <>
      {!hideTopNav && <Navbar />}
      <main className={isMobile && user ? "pb-24" : undefined}>
        <AnimatePresence mode="wait" initial={false}>
          <Routes location={location} key={location.pathname}>
            <Route path="/" element={wrap(<Landing />)} />
            <Route path="/auth" element={wrap(<Auth />)} />
            <Route path="/intro" element={<ProtectedRoute>{wrap(<IntroVideo />)}</ProtectedRoute>} />
            <Route path="/listings" element={<ProtectedRoute>{wrap(<Listings />)}</ProtectedRoute>} />
            <Route path="/listings/:id" element={<ProtectedRoute>{wrap(<ListingDetail />)}</ProtectedRoute>} />
            <Route path="/create-listing" element={<ProtectedRoute>{wrap(<CreateListing />)}</ProtectedRoute>} />
            <Route path="/edit-listing/:id" element={<ProtectedRoute>{wrap(<EditListing />)}</ProtectedRoute>} />
            <Route path="/dashboard" element={<ProtectedRoute>{wrap(<Dashboard />)}</ProtectedRoute>} />
            <Route path="/profile" element={<ProtectedRoute>{wrap(<Profile />)}</ProtectedRoute>} />
            <Route path="/profile/:id" element={<ProtectedRoute>{wrap(<Profile />)}</ProtectedRoute>} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={wrap(<NotFound />)} />
          </Routes>
        </AnimatePresence>
      </main>
      <BottomTabBar />
    </>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <AppContent />
          <InstallPrompt />
          <UpdateToast />
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
