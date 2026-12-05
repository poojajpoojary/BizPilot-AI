import { useEffect, useState } from "react";
import { api } from "./services/api.js";
import Login from "./Login.jsx";
import App from "./App.jsx";
export default function AuthGate(){const [user,setUser]=useState(null);const [checking,setChecking]=useState(true);
 useEffect(()=>{let active=true;api.me().then(account=>{if(active)setUser(account)}).catch(()=>{localStorage.removeItem("bizpilot_token");if(active)setUser(null)}).finally(()=>{if(active)setChecking(false)});return()=>{active=false}},[]);
 async function logout(){try{await api.logout()}finally{setUser(null)}}
 if(checking)return <div className="auth-loading">Loading BizPilot AI...</div>;
 return user?<App user={user} onLogout={logout}/>:<Login onLogin={setUser}/>;
}
