import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import { LayoutDashboard, Users, Database, Monitor, LogOut, CheckCircle2, ShieldCheck } from 'lucide-react';
import { Toaster } from '@/components/ui/sonner';
import Dashboard from './components/Dashboard';
import MasterManagement from './components/MasterManagement';
import CandidateMaster from './components/CandidateMaster';
import JobMonitor from './components/JobMonitor';
import TestCenter from './components/TestCenter';
import UserManagement from './components/UserManagement';
import { auth, db } from './lib/firebase';
import { onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signOut } from 'firebase/auth';
import { collection, query, where, getDocs } from 'firebase/firestore';
import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [isAuthorized, setIsAuthorized] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        if (u.email === 'aiworkshop92@gmail.com') {
          setIsAuthorized(true);
        } else {
          try {
            const q = query(collection(db, 'users'), where('email', '==', u.email?.toLowerCase()));
            const snapshot = await getDocs(q);
            setIsAuthorized(!snapshot.empty);
          } catch (error) {
            console.error("Auth check failed:", error);
            setIsAuthorized(false);
          }
        }
      } else {
        setIsAuthorized(null);
      }
      setLoading(false);
    });
  }, []);

  const login = () => {
    const provider = new GoogleAuthProvider();
    signInWithPopup(auth, provider);
  };

  const logout = () => signOut(auth);

  if (loading) return <div className="flex items-center justify-center h-screen">Loading...</div>;

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-slate-50">
        <div className="p-8 bg-white rounded-xl shadow-lg text-center max-w-md">
          <h1 className="text-3xl font-bold mb-4 text-indigo-800">RM Job Monitor</h1>
          <p className="text-slate-600 mb-8">Please sign in with your Google account to access the dashboard.</p>
          <Button onClick={login} className="w-full py-6 text-lg">Sign in with Google</Button>
        </div>
      </div>
    );
  }

  if (isAuthorized === false) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-slate-50">
        <div className="p-8 bg-white rounded-xl shadow-lg text-center max-w-md">
          <h1 className="text-3xl font-bold mb-4 text-red-600">Access Denied</h1>
          <p className="text-slate-600 mb-8">
            Your account ({user.email}) is not authorized to access this system. 
            Please contact an administrator to request access.
          </p>
          <Button onClick={logout} variant="outline" className="w-full">Sign Out</Button>
        </div>
      </div>
    );
  }

  return (
    <Router>
      <div className="flex h-screen bg-slate-50 overflow-hidden">
        {/* Sidebar */}
        <aside className="w-64 bg-white border-r border-slate-200 flex flex-col">
          <div className="p-6 border-bottom">
            <h1 className="text-xl font-bold text-indigo-800 flex items-center gap-2">
              <Monitor className="w-6 h-6 text-blue-600" />
              RM Monitor
            </h1>
          </div>
          
          <nav className="flex-1 p-4 space-y-2">
            <NavItem to="/" icon={<LayoutDashboard className="w-5 h-5" />} label="Dashboard" />
            <NavItem to="/monitor" icon={<Monitor className="w-5 h-5" />} label="Job Monitor" />
            <NavItem to="/candidates" icon={<Users className="w-5 h-5" />} label="Candidates" />
            <NavItem to="/master" icon={<Database className="w-5 h-5" />} label="Master Data" />
            <NavItem to="/users" icon={<ShieldCheck className="w-5 h-5" />} label="User Management" />
            <NavItem to="/tests" icon={<CheckCircle2 className="w-5 h-5" />} label="Test Center" />
          </nav>

          <div className="p-4 border-t border-slate-200">
            <div className="flex items-center gap-3 mb-4 p-2">
              <img src={user.photoURL} alt="" className="w-8 h-8 rounded-full" referrerPolicy="no-referrer" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-indigo-800 truncate">{user.displayName}</p>
                <p className="text-xs text-slate-500 truncate">{user.email}</p>
              </div>
            </div>
            <Button variant="ghost" className="w-full justify-start text-slate-600 hover:text-red-600" onClick={logout}>
              <LogOut className="w-5 h-5 mr-2" />
              Logout
            </Button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto p-8">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/monitor" element={<JobMonitor />} />
            <Route path="/candidates" element={<CandidateMaster />} />
            <Route path="/master" element={<MasterManagement />} />
            <Route path="/users" element={<UserManagement />} />
            <Route path="/tests" element={<TestCenter />} />
          </Routes>
        </main>
      </div>
      <Toaster />
    </Router>
  );
}

function NavItem({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) {
  return (
    <Link
      to={to}
      className="flex items-center gap-3 px-4 py-3 text-slate-600 rounded-lg hover:bg-slate-100 hover:text-indigo-800 transition-colors"
    >
      {icon}
      <span className="font-medium">{label}</span>
    </Link>
  );
}
