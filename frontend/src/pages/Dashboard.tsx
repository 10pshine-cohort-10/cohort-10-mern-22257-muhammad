import { useAuth } from '../context/AuthContext';

export default function Dashboard() {
  const { user, logout } = useAuth();

  return (
    <main className="container">
      <h1>Your notes</h1>
      <p className="text-muted">Signed in as {user?.name}</p>
      <button className="btn btn-secondary" type="button" onClick={logout}>
        Log out
      </button>
    </main>
  );
}
