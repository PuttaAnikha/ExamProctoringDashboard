import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../store/AuthContext";
import { MdOutlineMailOutline, MdLockOutline, MdOutlineVisibility, MdOutlineVisibilityOff } from "react-icons/md";

const Login = () => {
    const { login } = useAuth();
    const navigate = useNavigate();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [showForgotModal, setShowForgotModal] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!email || !password) {
            setError("Email and password are required.");
            return;
        }
        setError("");
        setSubmitting(true);
        try {
            const user = await login({ email, password });
            if (user.role === "admin" || user.role === "proctor") {
                navigate("/admin");
            } else {
                navigate("/student/profile");
            }
        } catch (err) {
            setError(err.message || "Invalid credentials.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div>
            <h2 className="text-xl font-bold text-white text-center mb-6">Access Account</h2>
            {error && (
                <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-lg p-3 mb-4 leading-relaxed">
                    {error}
                </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <label className="block text-slate-400 text-xs font-semibold mb-2">Email Address</label>
                    <div className="relative">
                        <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500">
                            <MdOutlineMailOutline className="text-lg" />
                        </span>
                        <input
                            type="email"
                            placeholder="name@example.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                            className="w-full pl-10 pr-4 py-3 bg-slate-900/60 border border-white/5 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-all animate-pulse-soft"
                        />
                    </div>
                </div>

                <div>
                    <div className="flex items-center justify-between mb-2">
                        <label className="block text-slate-400 text-xs font-semibold">Security Password</label>
                        <button
                            type="button"
                            onClick={() => setShowForgotModal(true)}
                            className="text-[10px] text-indigo-400 hover:text-indigo-300 font-semibold transition-all focus:outline-none"
                        >
                            Forgot Password?
                        </button>
                    </div>
                    <div className="relative">
                        <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500">
                            <MdLockOutline className="text-lg" />
                        </span>
                        <input
                            type={showPassword ? "text" : "password"}
                            placeholder="••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            className="w-full pl-10 pr-10 py-3 bg-slate-900/60 border border-white/5 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-all"
                        />
                        <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-500 hover:text-slate-300 transition-all focus:outline-none"
                            tabIndex="-1"
                        >
                            {showPassword ? (
                                <MdOutlineVisibilityOff className="text-lg" />
                            ) : (
                                <MdOutlineVisibility className="text-lg" />
                            )}
                        </button>
                    </div>
                </div>

                <button
                    type="submit"
                    disabled={submitting}
                    className="w-full bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-750 text-white font-bold py-3 px-4 rounded-xl text-sm transition-all focus:outline-none disabled:opacity-50 mt-2 shadow-lg shadow-indigo-500/10"
                >
                    {submitting ? "Logging in..." : "Login"}
                </button>
            </form>
            <div className="mt-6 text-center text-slate-400 text-xs">
                Don't have an account?{" "}
                <Link to="/register" className="text-indigo-400 hover:text-indigo-300 font-semibold transition-all">
                    Register Portal
                </Link>
            </div>

            {/* Forgot Password Information Modal */}
            {showForgotModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
                    <div className="bg-[#0b0f19] w-full max-w-sm rounded-2xl p-6 md:p-8 shadow-2xl border border-white/10 space-y-6 text-center">
                        <div className="w-12 h-12 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center mx-auto animate-pulse">
                            <MdLockOutline className="text-2xl text-indigo-400" />
                        </div>
                        <div className="space-y-2">
                            <h3 className="font-extrabold text-white text-lg">Reset Password</h3>
                            <p className="text-xs text-slate-300 leading-relaxed">
                                For security reasons, password resets are managed by your institution's administrator. Please contact your instructor or tech support at <strong className="text-indigo-400 font-semibold">support@aegisproctor.com</strong> to reset your credentials.
                            </p>
                        </div>
                        <div className="pt-2">
                            <button
                                onClick={() => setShowForgotModal(false)}
                                className="w-full py-2.5 bg-indigo-650 hover:bg-indigo-700 text-white font-extrabold rounded-xl text-xs transition-all shadow-md shadow-indigo-600/10 border border-indigo-500"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Login;
