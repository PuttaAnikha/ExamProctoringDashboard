import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../store/AuthContext";
import { changeUserPassword } from "../../api/authApi";
import { MdLockOutline, MdOutlineShield } from "react-icons/md";

const CreateNewPassword = () => {
    const { user, setUser } = useAuth();
    const navigate = useNavigate();
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setSuccess("");

        if (!password || !confirmPassword) {
            setError("All fields are required.");
            return;
        }

        if (password.length < 6) {
            setError("Password must be at least 6 characters long.");
            return;
        }

        if (password !== confirmPassword) {
            setError("Passwords do not match.");
            return;
        }

        setSubmitting(true);
        try {
            await changeUserPassword(password);
            setSuccess("Password changed successfully! Launching portal...");
            
            // Update the user state locally to remove first login flag
            if (user) {
                setUser({ ...user, isFirstLogin: false });
            }

            setTimeout(() => {
                if (user?.role === "admin" || user?.role === "proctor") {
                    navigate("/admin");
                } else {
                    navigate("/student/profile");
                }
            }, 1500);
        } catch (err) {
            setError(err.response?.data?.message || "Failed to update password. Please try again.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#070a13] bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(99,102,241,0.15),rgba(255,255,255,0))] flex items-center justify-center p-4">
            <div className="w-full max-w-md">
                <div className="flex flex-col items-center mb-6">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/25 mb-3">
                        <MdOutlineShield className="text-2xl text-white" />
                    </div>
                    <h1 className="text-xl font-extrabold text-white tracking-tight">Security Credentials Required</h1>
                    <p className="text-xs text-slate-400 mt-1">Please create a new password before continuing</p>
                </div>

                <div className="glass rounded-2xl p-8 shadow-2xl relative overflow-hidden border border-white/5">
                    <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-indigo-500 via-violet-500 to-indigo-500"></div>
                    
                    {error && (
                        <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl p-3 mb-4">
                            {error}
                        </div>
                    )}

                    {success && (
                        <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs rounded-xl p-3 mb-4">
                            {success}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label className="block text-slate-400 text-xs font-semibold mb-2">New Security Password</label>
                            <div className="relative">
                                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500">
                                    <MdLockOutline className="text-lg" />
                                </span>
                                <input
                                    type="password"
                                    placeholder="Min 6 characters"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    required
                                    className="w-full pl-10 pr-4 py-2.5 bg-slate-900/60 border border-white/5 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-all"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-slate-400 text-xs font-semibold mb-2">Confirm New Password</label>
                            <div className="relative">
                                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500">
                                    <MdLockOutline className="text-lg" />
                                </span>
                                <input
                                    type="password"
                                    placeholder="Re-enter password"
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    required
                                    className="w-full pl-10 pr-4 py-2.5 bg-slate-900/60 border border-white/5 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-all"
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={submitting}
                            className="w-full bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-750 text-white font-bold py-3 px-4 rounded-xl text-sm transition-all focus:outline-none disabled:opacity-50 mt-4 shadow-lg shadow-indigo-500/10"
                        >
                            {submitting ? "Saving Password..." : "Update Credentials"}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default CreateNewPassword;
