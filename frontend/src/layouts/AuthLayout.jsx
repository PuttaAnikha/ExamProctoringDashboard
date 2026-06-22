import React from "react";
import { Outlet, Navigate } from "react-router-dom";
import { useAuth } from "../store/AuthContext";
import { MdOutlineShield } from "react-icons/md";

const AuthLayout = () => {
    const { user, loading } = useAuth();

    if (loading) {
        return null;
    }

    // Redirect logged-in users to their respective dashboards
    if (user) {
        if (user.role === "admin" || user.role === "proctor") {
            return <Navigate to="/admin" replace />;
        }
        return <Navigate to="/student/profile" replace />;
    }

    return (
        <div className="min-h-screen bg-[#070a13] bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(99,102,241,0.15),rgba(255,255,255,0))] flex items-center justify-center p-4">
            <div className="w-full max-w-md">
                <div className="flex flex-col items-center mb-6">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/25 mb-3">
                        <MdOutlineShield className="text-2xl text-white" />
                    </div>
                    <h1 className="text-2xl font-extrabold text-white tracking-tight">Aegis</h1>
                    <p className="text-xs text-slate-400 mt-1">Online Exam Proctoring Platform</p>
                </div>
                
                <div className="glass rounded-2xl p-8 shadow-2xl relative overflow-hidden border border-white/5">
                    <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-indigo-500 via-violet-500 to-indigo-500"></div>
                    <Outlet />
                </div>
            </div>
        </div>
    );
};

export default AuthLayout;
