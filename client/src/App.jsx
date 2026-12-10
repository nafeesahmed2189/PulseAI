import { Navigate, Route, Routes } from "react-router-dom";
import Footer from "./components/footer.jsx";
import Logo from "./components/logo.jsx";
import ProtectedRoute from "./components/protectedRoute.jsx";
import PublicRoute from "./components/publicRoute.jsx";
import LoginPage from "./pages/users/login.jsx";
import ForgotPasswordPage from "./pages/users/forgotPassword.jsx";
import ProfilePage from "./pages/users/profile.jsx";
import SignupPage from "./pages/users/signup.jsx";
import AppearancePage from "./pages/users/appearance.jsx";
import StartChat from "./pages/startChat.jsx";
import DocumentPage from "./pages/documentPage.jsx";
import ProjectsPage from "./pages/projectsPage.jsx";

function App() { 
  return (
    <Logo>
      <Routes>
        <Route
          path="/"
          element={<StartChat />}
        >
          {/* Keep the chat page mounted while switching between home and a conversation. */}
          <Route path="chat" />
          <Route
            path="chat/document/:documentId/:conversationId?"
            element={
              <ProtectedRoute>
                <></>
              </ProtectedRoute>
            }
          />
          <Route
            path="chat/:conversationId"
            element={
              <ProtectedRoute>
                <></>
              </ProtectedRoute>
            }
          />
        </Route>
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile/appearance"
          element={
            <ProtectedRoute>
              <AppearancePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/library"
          element={
            <ProtectedRoute>
              <DocumentPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/library/:documentId"
          element={
            <ProtectedRoute>
              <DocumentPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/projects"
          element={
            <ProtectedRoute>
              <ProjectsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/projects/:projectId"
          element={
            <ProtectedRoute>
              <ProjectsPage />
            </ProtectedRoute>
          }
        />

        {/* Public auth routes (redirect to home if already logged in) */}
        <Route
          path="/login"
          element={
            <PublicRoute>
              <LoginPage />
            </PublicRoute>
          }
        />
        <Route
          path="/forgot-password"
          element={
            <PublicRoute>
              <ForgotPasswordPage />
            </PublicRoute>
          }
        />
        <Route
          path="/signup"
          element={
            <PublicRoute>
              <SignupPage />
            </PublicRoute>
          }
        />

        {/* Unknown URLs return to the public home page. */}
        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />
      </Routes>
      <Footer />
    </Logo>
  );
}

export default App;
