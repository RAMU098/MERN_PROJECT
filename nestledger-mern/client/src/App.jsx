import { lazy, Suspense } from "react";
import { Link, Route, Routes, useLocation } from "react-router-dom";
import { MotionConfig, motion } from "framer-motion";
import Install from "./components/Install";
import Navbar, { Footer } from "./components/Navbar";
import { Provider, Protected } from "./context/AuthContext";
import Home from "./pages/Home";
import NestAI from "./components/NestAI";

const Overview = lazy(() => import("./pages/Overview")),
  Insights = lazy(() => import("./pages/Insights")),
  Messages = lazy(() => import("./pages/Messages"));
const Match = lazy(() => import("./pages/Match"));
const Space = lazy(() => import("./pages/Space"));
const Verify = lazy(() => import("./pages/Verify"));
import Notices from "./components/Notices";
const Calendar = lazy(() => import("./pages/Calendar"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Account = lazy(() => import("./pages/Account"));
import CompareTray from "./components/CompareTray";
import { Collections } from "./context/Collections";
const Collection = lazy(() => import("./pages/Collection"));
const Recovery = lazy(() => import("./pages/Recovery"));
const Explore = lazy(() => import("./pages/Explore"));
const Detail = lazy(() => import("./pages/PropertyDetail"));
const Editor = lazy(() => import("./pages/Editor"));
const scenes = {
  buy: 2,
  rent: 6,
  lands: 4,
  properties: 1,
  saved: 7,
  dashboard: 10,
  login: 0,
  register: 2,
  about: 11,
  contact: 3,
  profile: 6,
  add: 7,
};
export default function App() {
  const loc = useLocation();
  return (
    <MotionConfig reducedMotion="user">
      <Provider>
        <Collections>
          <a className="skip-link" href="#main">
            Skip to content
          </a>
          {loc.pathname !== "/" && (
            <div
              aria-hidden="true"
              className="page-scene"
              style={{
                backgroundImage:
                  "url(/images/" +
                  (scenes[loc.pathname.split("/")[1]] ?? 0) +
                  ".jpg)",
              }}
            />
          )}
          <Navbar />
          <div className="read-progress" />
          <motion.main
            id="main"
            key={loc.pathname}
            initial={{ opacity: 0.5 }}
            animate={{ opacity: 1 }}
            className={loc.pathname === "/" ? "" : "wrap interior scenic"}
          >
            <Suspense
              fallback={
                <img
                  className="loading-mark"
                  width="60"
                  src="/nestledger.svg"
                  alt="Loading"
                />
              }
            >
              <Routes>
                <Route
                  path="/calendar"
                  element={
                    <Protected>
                      <Calendar />
                    </Protected>
                  }
                />
                <Route
                  path="/notifications"
                  element={
                    <Protected>
                      <Notices />
                    </Protected>
                  }
                />
                <Route
                  path="/verify"
                  element={
                    <Protected>
                      <Verify />
                    </Protected>
                  }
                />
                <Route
                  path="/space"
                  element={
                    <Protected>
                      <Space />
                    </Protected>
                  }
                />
                <Route path="/match" element={<Match />} />
                <Route path="/insights" element={<Insights />} />
                <Route
                  path="/customer"
                  element={
                    <Protected>
                      <Overview customer />
                    </Protected>
                  }
                />
                <Route
                  path="/messages"
                  element={
                    <Protected>
                      <Messages />
                    </Protected>
                  }
                />
                <Route path="/forgot-password" element={<Recovery />} />
                <Route path="/reset-password/:token" element={<Recovery />} />
                <Route path="/compare" element={<Collection />} />
                <Route
                  path="/recently-viewed"
                  element={<Collection recent />}
                />
                <Route path="/explore-map" element={<Explore />} />
                <Route path="/" element={<Home />} />
                {[
                  "buy",
                  "rent",
                  "lands",
                  "properties",
                  "dashboard",
                  "saved",
                ].map((page) => {
                  const view = <Dashboard page={page} />;
                  return (
                    <Route
                      key={page}
                      path={"/" + page}
                      element={
                        ["dashboard", "saved"].includes(page) ? (
                          <Protected>{view}</Protected>
                        ) : (
                          view
                        )
                      }
                    />
                  );
                })}
                <Route
                  path="/favorites"
                  element={
                    <Protected>
                      <Dashboard page="saved" />
                    </Protected>
                  }
                />
                <Route path="/properties/:id" element={<Detail />} />
                {["login", "register", "profile", "contact", "about"].map(
                  (page) => (
                    <Route
                      key={page}
                      path={"/" + page}
                      element={
                        page === "profile" ? (
                          <Protected>
                            <Account page={page} />
                          </Protected>
                        ) : (
                          <Account page={page} />
                        )
                      }
                    />
                  ),
                )}
                {["/properties/new", "/add", "/properties/:id/edit"].map(
                  (path) => (
                    <Route
                      key={path}
                      path={path}
                      element={
                        <Protected>
                          <Editor />
                        </Protected>
                      }
                    />
                  ),
                )}
                <Route
                  path="*"
                  element={
                    <>
                      <h1>Page not found</h1>
                      <Link to="/">Return home</Link>
                    </>
                  }
                />
              </Routes>
            </Suspense>
          </motion.main>
          <Install />
          <Footer />
          <CompareTray />
          <NestAI />
        </Collections>
      </Provider>
    </MotionConfig>
  );
}
