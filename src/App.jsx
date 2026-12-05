import OwnerDashboard from "./components/OwnerDashboard";
import CustomerDashboard from "./components/CustomerDashboard";

export default function App({ user, onLogout }) {
  return user.role === "owner"
    ? <OwnerDashboard user={user} onLogout={onLogout} />
    : <CustomerDashboard user={user} onLogout={onLogout} />;
}