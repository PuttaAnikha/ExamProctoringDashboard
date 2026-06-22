import React from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../store/AuthContext";

const ProtectedRoute = ({ allowedRoles }) => {
    const { user, loading } = useAuth();
    const location = useLocation();

    if (loading) {
        return (
            <div className="min-h-screen bg-[#0b0f17] flex flex-col items-center justify-center text-white">
                <div className="relative w-12 h-12">
                    <div className="absolute inset-0 rounded-full border-4 border-slate-800 border-t-indigo-500 animate-spin"></div>
                </div>
                <p className="mt-4 text-slate-400 text-sm tracking-wide animate-pulse-soft">Initializing portal...</p>
            </div>
        );
    }

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    // Force password change if it's their first login
    if (user.isFirstLogin && location.pathname !== "/change-password") {
        return <Navigate to="/change-password" replace />;
    }

    // Prevent access to /change-password if not first login
    if (!user.isFirstLogin && location.pathname === "/change-password") {
        if (user.role === "admin" || user.role === "proctor") {
            return <Navigate to="/admin" replace />;
        }
        return <Navigate to="/student/profile" replace />;
    }

    if (allowedRoles && !allowedRoles.includes(user.role)) {
        // If role is unauthorized, redirect to their default home dashboard
        if (user.role === "admin" || user.role === "proctor") {
            return <Navigate to="/admin" replace />;
        }
        return <Navigate to="/student/profile" replace />;
    }

    return <Outlet />;
};

export default ProtectedRoute;
