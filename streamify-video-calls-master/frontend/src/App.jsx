import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router";

const HomePage = lazy(() => import("./pages/HomePage.jsx"));
const SignUpPage = lazy(() => import("./pages/SignUpPage.jsx"));
const LoginPage = lazy(() => import("./pages/LoginPage.jsx"));
const NotificationsPage = lazy(() => import("./pages/NotificationsPage.jsx"));
const CallPage = lazy(() => import("./pages/CallPage.jsx"));
const ChatPage = lazy(() => import("./pages/ChatPage.jsx"));
const OnboardingPage = lazy(() => import("./pages/OnboardingPage.jsx"));
const GroupChatPage = lazy(() => import("./pages/GroupChatPage.jsx"));
const AdminPage = lazy(() => import("./pages/AdminPage.jsx"));

import { Toaster } from "react-hot-toast";
import { RefreshCw, ShipWheelIcon } from "lucide-react";

import PageLoader from "./components/PageLoader.jsx";
import PageErrorBoundary from "./components/PageErrorBoundary.jsx";
import useAuthUser from "./hooks/useAuthUser.js";
import Layout from "./components/Layout.jsx";
import { useThemeStore } from "./store/useThemeStore.js";

const App = () => {
  const { isLoading, authUser, error: authError, refetch } = useAuthUser();
  const { theme } = useThemeStore();

  const isAuthenticated = Boolean(authUser);
  const isOnboarded = authUser?.isOnboarded;

  if (isLoading) return <PageLoader />;
  if (authError) {
    const isSuspended = authError.response?.data?.code === "ACCOUNT_SUSPENDED";
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#101b19] px-5 py-12 text-[#f4f7f5]">
        <section className="w-full max-w-lg rounded-3xl border border-white/10 bg-white/[0.04] p-7 shadow-2xl shadow-black/20 sm:p-10" role="alert">
          <div className="mb-8 flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-2xl bg-emerald-400/10 text-emerald-300">
              <ShipWheelIcon className="size-6" aria-hidden="true" />
            </span>
            <span className="text-xl font-semibold tracking-tight">Streamify</span>
          </div>
          <span className="inline-flex rounded-full border border-amber-300/20 bg-amber-300/10 px-3 py-1 text-xs font-medium text-amber-200">
            {isSuspended ? "Account access paused" : "API connection unavailable"}
          </span>
          <h1 className="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl">
            {isSuspended ? "Your account is suspended." : "Your conversations are waiting."}
          </h1>
          <p className="mt-4 leading-7 text-white/65">
            {isSuspended
              ? "Contact the Streamify administrator if you believe this is a mistake."
              : "Streamify could not reach its account service. Check that the API is deployed and its URL is configured, then retry."}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-8 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-300 px-5 font-semibold text-[#10221c] transition hover:bg-emerald-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-200"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            Retry connection
          </button>
        </section>
      </main>
    );
  }

  return (
    <div className="min-h-dvh" data-theme={theme}>
      <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route
          path="/"
          element={
            isAuthenticated && isOnboarded ? (
              <Layout showSidebar={true}>
                <HomePage />
              </Layout>
            ) : (
              <Navigate to={!isAuthenticated ? "/login" : "/onboarding"} />
            )
          }
        />
        <Route
          path="/signup"
          element={
            !isAuthenticated ? <SignUpPage /> : <Navigate to={isOnboarded ? "/" : "/onboarding"} />
          }
        />
        <Route
          path="/login"
          element={
            !isAuthenticated ? <LoginPage /> : <Navigate to={isOnboarded ? "/" : "/onboarding"} />
          }
        />
        <Route
          path="/notifications"
          element={
            isAuthenticated && isOnboarded ? (
              <Layout showSidebar={true}>
                <NotificationsPage />
              </Layout>
            ) : (
              <Navigate to={!isAuthenticated ? "/login" : "/onboarding"} />
            )
          }
        />
        <Route
          path="/call/:id"
          element={
            isAuthenticated && isOnboarded ? (
              <CallPage />
            ) : (
              <Navigate to={!isAuthenticated ? "/login" : "/onboarding"} />
            )
          }
        />

        <Route
          path="/chat/:id"
          element={
            isAuthenticated && isOnboarded ? (
              <Layout showSidebar={false}>
                <PageErrorBoundary>
                  <ChatPage />
                </PageErrorBoundary>
              </Layout>
            ) : (
              <Navigate to={!isAuthenticated ? "/login" : "/onboarding"} />
            )
          }
        />
        <Route
          path="/groups"
          element={
            isAuthenticated && isOnboarded ? (
              <Layout showSidebar={false}><GroupChatPage /></Layout>
            ) : (
              <Navigate to={!isAuthenticated ? "/login" : "/onboarding"} />
            )
          }
        />
        <Route
          path="/admin"
          element={
            !isAuthenticated ? <Navigate to="/login" /> : !isOnboarded ? <Navigate to="/onboarding" /> : authUser?.isAdmin ? (
              <Layout showSidebar={true}><AdminPage /></Layout>
            ) : <Navigate to="/" replace />
          }
        />

        <Route
          path="/onboarding"
          element={
            isAuthenticated ? (
              !isOnboarded ? (
                <OnboardingPage />
              ) : (
                <Navigate to="/" />
              )
            ) : (
              <Navigate to="/login" />
            )
          }
        />
      </Routes>
      </Suspense>

      <Toaster />
    </div>
  );
};
export default App;
