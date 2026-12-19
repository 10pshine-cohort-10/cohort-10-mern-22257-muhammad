import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { logout } = useAuth();

  return (
    <header className="navbar">
      <nav className="navbar-inner" aria-label="Main">
        <NavLink className="navbar-brand" to="/">
          Notes App
        </NavLink>
        <div className="navbar-links">
          <NavLink to="/" end>
            Notes
          </NavLink>
          <NavLink to="/profile">Profile</NavLink>
          <button className="btn btn-secondary" type="button" onClick={logout}>
            Log out
          </button>
        </div>
      </nav>
    </header>
  );
}
