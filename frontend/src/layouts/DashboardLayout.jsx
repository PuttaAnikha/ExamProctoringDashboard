import React, { useState, useEffect } from "react";
import { Outlet, Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../store/AuthContext";
import { 
    MdOutlineDashboard, MdOutlineAnalytics, MdOutlineSettings, MdOutlineLogout, 
    MdMenu, MdClose, MdOutlineShield, MdOutlinePostAdd, MdOutlineListAlt, 
    MdOutlineHistory, MdOutlinePerson, MdOutlineLiveTv, MdOutlineWbSunny, 
    MdOutlineNightlightRound
} from "react-icons/md";

const DashboardLayout = () => {
    const { user, logout } = useAuth();
    const [sidebarOpen, setSidebarOpen] = useState(window.innerWidth >= 768);
    const [theme, setTheme] = useState(localStorage.getItem("app-theme") || "dark");
    const location = useLocation();
    const navigate = useNavigate();

    useEffect(() => {
        const root = document.documentElement;
        if (theme === "light") {
            root.classList.add("light-theme");
        } else {
            root.classList.remove("light-theme");
        }
        localStorage.setItem("app-theme", theme);
    }, [theme]);

    useEffect(() => {
        const handleResize = () => {
            if (window.innerWidth >= 768) {
                setSidebarOpen(true);
            } else {
                setSidebarOpen(false);
            }
        };
        handleResize();
        window.addEventListener("resize", handleResize);
        return () => window.removeEventListener("resize", handleResize);
    }, []);

    const toggleTheme = () => {
        setTheme(prev => (prev === "dark" ? "light" : "dark"));
    };

    const handleLogout = async () => {
        await logout();
        navigate("/login");
    };

    const isAdmin = user?.role === "admin";
    const isProctor = user?.role === "proctor";
    const isStudent = user?.role === "student";

    const sidebarItems = [];

    if (isAdmin || isProctor) {
        sidebarItems.push({
            name: "Dashboard",
            path: "/admin",
            icon: <MdOutlineDashboard />
        });
        sidebarItems.push({
            name: "Integrity Analytics",
            path: "/admin/analytics",
            icon: <MdOutlineAnalytics />
        });
        if (isAdmin) {
            sidebarItems.push({
                name: "Create Exam",
                path: "/admin/create-exam",
                icon: <MdOutlinePostAdd />
            });
            sidebarItems.push({
                name: "Invite Admin",
                path: "/admin/add-admin",
                icon: <MdOutlineSettings />
            });
        }
        sidebarItems.push({
            name: "Live Monitor",
            path: "/proctor/live-monitor",
            icon: <MdOutlineLiveTv />
        });
    } else if (isStudent) {
        sidebarItems.push({
            name: "Available Exams",
            path: "/student",
            icon: <MdOutlineListAlt />
        });
        sidebarItems.push({
            name: "My Submissions",
            path: "/student/history",
            icon: <MdOutlineHistory />
        });
        sidebarItems.push({
            name: "My Profile",
            path: "/student/profile",
            icon: <MdOutlinePerson />
        });
    }

    return (
        <div className="min-h-screen bg-[#070a13] text-slate-100 flex transition-colors duration-250">
            {/* Sidebar */}
            <aside className={`bg-[#0a0e1a] border-r border-white/5 flex flex-col justify-between fixed inset-y-0 left-0 z-50 md:sticky h-screen transition-all duration-300 shrink-0 ${
                sidebarOpen ? "w-64 translate-x-0" : "w-0 -translate-x-full md:w-0 md:translate-x-0 md:hidden"
            }`}>
                <div>
                    <div className="h-16 flex items-center justify-between px-6 border-b border-white/5">
                        <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-indigo-500 to-violet-600 flex items-center justify-center shadow-md shadow-indigo-500/10 shrink-0">
                                <MdOutlineShield className="text-white text-lg" />
                            </div>
                            <span className="font-extrabold text-sm tracking-wider uppercase text-white truncate">Aegis Portal</span>
                        </div>
                        <button 
                            onClick={() => setSidebarOpen(false)} 
                            className="md:hidden text-slate-400 hover:text-white"
                        >
                            <MdClose className="text-xl" />
                        </button>
                    </div>
                    
                    <nav className="p-4 space-y-1">
                        {sidebarItems.map((item) => {
                            const active = location.pathname === item.path;
                            return (
                                <Link
                                    key={item.path}
                                    to={item.path}
                                    onClick={() => {
                                        if (window.innerWidth < 768) {
                                            setSidebarOpen(false);
                                        }
                                    }}
                                    className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all ${
                                        active 
                                        ? "bg-indigo-600/15 text-indigo-400 border-l-2 border-indigo-500 shadow-md shadow-indigo-500/5" 
                                        : "text-slate-400 hover:text-slate-100 hover:bg-white/5"
                                    }`}
                                >
                                    <span className="text-lg shrink-0">{item.icon}</span>
                                    <span>{item.name}</span>
                                </Link>
                            );
                        })}
                    </nav>
                </div>

                <div className="p-4 border-t border-white/5">
                    <div className="flex items-center gap-3 mb-4 px-2">
                        <div className="w-9 h-9 rounded-full bg-indigo-950/40 border border-indigo-500/20 flex items-center justify-center font-bold text-indigo-400 text-sm shrink-0">
                            {user?.name?.substring(0, 2).toUpperCase()}
                        </div>
                        <div className="overflow-hidden">
                            <h4 className="text-xs font-semibold text-white truncate">{user?.name}</h4>
                            <p className="text-[10px] text-slate-400 capitalize">{user?.role}</p>
                        </div>
                    </div>
                    <button
                        onClick={handleLogout}
                        className="flex items-center gap-3 rounded-lg text-xs font-medium text-red-400 hover:bg-red-500/10 transition-all border border-red-500/10 px-4 py-2.5 w-full"
                    >
                        <MdOutlineLogout className="text-sm shrink-0" />
                        <span>Logout</span>
                    </button>
                </div>
            </aside>

            {/* Mobile Sidebar overlay */}
            {sidebarOpen && (
                <div 
                    className="fixed inset-0 z-40 bg-black/60 md:hidden backdrop-blur-sm"
                    onClick={() => setSidebarOpen(false)}
                />
            )}

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Navbar */}
                <header className="h-16 border-b border-white/5 flex items-center justify-between px-6 bg-[#0a0e1a]/40 backdrop-blur-md sticky top-0 z-30">
                    <div className="flex items-center gap-4">
                        <button 
                            className="text-slate-400 hover:text-white p-1.5 rounded hover:bg-white/5 transition-all"
                            onClick={() => setSidebarOpen(!sidebarOpen)}
                            title="Toggle Sidebar"
                        >
                            <MdMenu className="text-2xl" />
                        </button>
                        <h2 className="text-sm font-semibold text-white capitalize">
                            {user?.role} Management Portal
                        </h2>
                    </div>

                    <div className="flex items-center gap-4">
                        <button 
                            onClick={toggleTheme} 
                            className="w-9 h-9 rounded-xl bg-slate-900/60 border border-white/5 flex items-center justify-center text-slate-400 hover:text-slate-100 transition-all hover:bg-white/5"
                            title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
                        >
                            {theme === "dark" ? <MdOutlineWbSunny className="text-lg" /> : <MdOutlineNightlightRound className="text-lg text-indigo-500 animate-pulse" />}
                        </button>
                        <div className="hidden sm:flex flex-col items-end text-right">
                            <span className="text-xs font-semibold text-white">{user?.name}</span>
                            <span className="text-[9px] text-indigo-400 font-medium uppercase tracking-wider">{user?.role}</span>
                        </div>
                        <div className="w-8 h-8 rounded-full bg-indigo-600/20 border border-indigo-500/20 flex items-center justify-center font-bold text-indigo-400 text-xs shadow-inner">
                            {user?.name?.substring(0, 1).toUpperCase()}
                        </div>
                    </div>
                </header>

                {/* Dashboard Router Outlet */}
                <main className="flex-1 overflow-y-auto p-6 md:p-8">
                    <Outlet />
                </main>
            </div>
        </div>
    );
};

export default DashboardLayout;

