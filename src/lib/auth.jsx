import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation } from 'react-router';
import { api, getToken, setToken, setUnauthorizedHandler } from './api.js';
import { resetSocket } from './socket.js';
import { forgetUser, identifyUser } from './analytics.js';
import { Spinner } from '../components/ui.jsx';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!getToken());

  const signout = useCallback(() => {
    setToken(null);
    setUser(null);
    resetSocket();
    forgetUser();
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(signout);
    if (!getToken()) return;
    api.get('/auth/me')
      .then((d) => setUser(d.user))
      // Only a rejected token ends the session; a network blip or rate limit must not sign people out.
      .catch((err) => { if (err?.status === 401) signout(); })
      .finally(() => setReady(true));
  }, [signout]);

  useEffect(() => { if (user) identifyUser(user); }, [user]);

  const accept = useCallback(({ token, user }) => {
    setToken(token);
    setUser(user);
    resetSocket();
    return user;
  }, []);

  const value = useMemo(() => ({
    user,
    ready,
    signin: (email, password) => api.post('/auth/signin', { email, password }).then(accept),
    signup: (name, email, password) => api.post('/auth/signup', { name, email, password }).then(accept),
    signout,
    setUser,
  }), [user, ready, accept, signout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

/** Wrap pages that need a signed-in user. Sends others to /signin and back afterwards. */
export function RequireAuth({ children }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <div className="page-center"><Spinner /></div>;
  if (!user) return <Navigate to={`/signin?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  return children;
}
