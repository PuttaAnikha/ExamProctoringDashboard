import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { addAdmin } from "../../api/proctorApi";
import { MdOutlineArrowBack, MdOutlinePersonAddAlt } from "react-icons/md";

const AddAdmin = () => {
    const navigate = useNavigate();
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!name || !email || !password) {
            setError("All fields are required.");
            return;
        }

        setError("");
        setSuccess("");
        setSubmitting(true);
        try {
            await addAdmin({ name, email, password });
            setSuccess(`Administrator "${name}" registered successfully!`);
            setName("");
            setEmail("");
            setPassword("");
        } catch (err) {
            setError(err.response?.data?.message || "Failed to add new administrator.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="max-w-md mx-auto space-y-6">
            <div className="flex items-center gap-3">
                <button
                    onClick={() => navigate("/admin")}
                    className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-300 flex items-center justify-center border border-white/5 transition-all"
                >
                    <MdOutlineArrowBack className="text-lg" />
                </button>
                <div>
                    <h1 className="text-xl font-bold text-white tracking-tight">Invite Administrator</h1>
                    <p className="text-[10px] text-slate-400">Register secondary administrative credentials</p>
                </div>
            </div>

            {error && (
                <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl p-4">
                    {error}
                </div>
            )}

            {success && (
                <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs rounded-xl p-4">
                    {success}
                </div>
            )}

            <div className="glass-card rounded-xl border border-white/5 p-6 md:p-8">
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-slate-300 text-xs font-semibold mb-2">Admin Full Name</label>
                        <input
                            type="text"
                            placeholder="Secondary Admin Name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            required
                            className="w-full px-4 py-2.5 bg-slate-900/60 border border-white/5 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500 transition-all"
                        />
                    </div>

                    <div>
                        <label className="block text-slate-300 text-xs font-semibold mb-2">Email Address</label>
                        <input
                            type="email"
                            placeholder="admin.email@example.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                            className="w-full px-4 py-2.5 bg-slate-900/60 border border-white/5 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500 transition-all"
                        />
                    </div>

                    <div>
                        <label className="block text-slate-300 text-xs font-semibold mb-2">Security Password</label>
                        <input
                            type="password"
                            placeholder="Minimum 6 characters"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            className="w-full px-4 py-2.5 bg-slate-900/60 border border-white/5 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500 transition-all"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={submitting}
                        className="w-full flex items-center justify-center gap-2 bg-indigo-605 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-4 rounded-xl text-sm transition-all focus:outline-none disabled:opacity-50 mt-4 shadow-lg shadow-indigo-500/10"
                    >
                        <MdOutlinePersonAddAlt className="text-lg" />
                        {submitting ? "Processing Invitation..." : "Add Administrator"}
                    </button>
                </form>
            </div>
        </div>
    );
};

export default AddAdmin;
