import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../store/AuthContext";
import { MdOutlineMailOutline, MdLockOutline, MdOutlinePerson, MdOutlineConfirmationNumber } from "react-icons/md";

const Register = () => {
    const { register } = useAuth();
    const navigate = useNavigate();
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [role, setRole] = useState("student");
    const [rollNumber, setRollNumber] = useState("");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!name || !email || !password || !role) {
            setError("All standard fields are required.");
            return;
        }
        if (role === "student" && !rollNumber) {
            setError("Roll number is required for students.");
            return;
        }
        setError("");
        setSuccess("");
        setSubmitting(true);
        try {
            const payload = {
                name,
                email,
                password,
                role,
                rollNumber: role === "student" ? rollNumber : ""
            };
            await register(payload);
            setSuccess("Account registered successfully! Redirecting to login...");
            setTimeout(() => {
                navigate("/login");
            }, 2000);
        } catch (err) {
            setError(err.message || "Registration failed. Note: admin registrations might be restricted.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div>
            <h2 className="text-xl font-bold text-white text-center mb-6">Create Account</h2>
            {error && (
                <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-lg p-3 mb-4 leading-relaxed animate-pulse-soft">
                    {error}
                </div>
            )}
            {success && (
                <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs rounded-lg p-3 mb-4 leading-relaxed">
                    {success}
                </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <label className="block text-slate-400 text-xs font-semibold mb-1">Full Name</label>
                    <div className="relative">
                        <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500">
                            <MdOutlinePerson className="text-lg" />
                        </span>
                        <input
                            type="text"
                            placeholder="John Doe"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            required
                            className="w-full pl-10 pr-4 py-2.5 bg-slate-900/60 border border-white/5 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-all"
                        />
                    </div>
                </div>

                <div>
                    <label className="block text-slate-400 text-xs font-semibold mb-1">Email Address</label>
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
                            className="w-full pl-10 pr-4 py-2.5 bg-slate-900/60 border border-white/5 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-all"
                        />
                    </div>
                </div>

                <div>
                    <label className="block text-slate-400 text-xs font-semibold mb-1">Password</label>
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
                    <label className="block text-slate-400 text-xs font-semibold mb-1">Account Role</label>
                    <select
                        value={role}
                        onChange={(e) => {
                            setRole(e.target.value);
                            setError("");
                        }}
                        className="w-full px-4 py-2.5 bg-slate-900/60 border border-white/5 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500 transition-all"
                    >
                        <option value="student">Student</option>
                        <option value="proctor">Proctor</option>
                    </select>
                </div>

                {role === "student" && (
                    <div>
                        <label className="block text-slate-400 text-xs font-semibold mb-1">Roll Number</label>
                        <div className="relative">
                            <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500">
                                <MdOutlineConfirmationNumber className="text-lg" />
                            </span>
                            <input
                                type="text"
                                placeholder="A25-STUDENT-001"
                                value={rollNumber}
                                onChange={(e) => setRollNumber(e.target.value)}
                                required={role === "student"}
                                className="w-full pl-10 pr-4 py-2.5 bg-slate-900/60 border border-white/5 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-all"
                            />
                        </div>
                    </div>
                )}

                <button
                    type="submit"
                    disabled={submitting}
                    className="w-full bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-750 text-white font-bold py-3 px-4 rounded-xl text-sm transition-all focus:outline-none disabled:opacity-50 mt-2 shadow-lg shadow-indigo-500/10"
                >
                    {submitting ? "Processing Account..." : "Create Account"}
                </button>
            </form>
            <div className="mt-6 text-center text-slate-400 text-xs">
                Already have an account?{" "}
                <Link to="/login" className="text-indigo-400 hover:text-indigo-300 font-semibold transition-all">
                    Sign In
                </Link>
            </div>
        </div>
    );
};

export default Register;
