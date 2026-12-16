import { createContext, useContext, useState } from 'react';

const AuthContext = createContext(null);

function loadStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('league-user') || 'null');
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadStoredUser);

  function signIn(session) {
    localStorage.setItem('league-token', session.token);
    localStorage.setItem('league-user', JSON.stringify(session.user));
    setUser(session.user);
  }

  function signOut() {
    localStorage.removeItem('league-token');
    localStorage.removeItem('league-user');
    setUser(null);
  }

  function updateFavouriteTeams(teamIds) {
    const nextUser = { ...user, favouriteTeams: teamIds };
    localStorage.setItem('league-user', JSON.stringify(nextUser));
    setUser(nextUser);
  }

  return (
    <AuthContext.Provider value={{ user, signIn, signOut, updateFavouriteTeams }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within AuthProvider');
  return value;
}
