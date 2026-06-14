import exp from "express";
import jwt from "jsonwebtoken";
import { UserModel } from "../models/UserModel.js";
import VerifyToken from "../middlewares/VerifyToken.js";

export const authApp = exp.Router();

// Route: Register
authApp.post("/register", async (req, res) => {
    try {
        const { name, email, password, role, rollNumber } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({ message: "Name, email, and password are required" });
        }

        // Duplicate email validation
        const existingUser = await UserModel.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ message: "Email is already registered" });
        }

        // Role validation (case-insensitive conversion)
        const validRoles = ["student", "admin", "proctor"];
        const userRole = role ? role.toLowerCase() : "student";
        if (!validRoles.includes(userRole)) {
            return res.status(400).json({ message: "Invalid role specified" });
        }

        // Restrict admin registration if an admin already exists
        if (userRole === "admin") {
            const adminCount = await UserModel.countDocuments({ role: "admin" });
            if (adminCount > 0) {
                return res.status(400).json({ message: "Admin registration is restricted. Only an existing admin can add another admin." });
            }
        }

        // Student roll number validation
        if (userRole === "student" && !rollNumber) {
            return res.status(400).json({ message: "Roll number is required for students" });
        }

        const newUser = new UserModel({
            name,
            email,
            password,
            role: userRole,
            rollNumber: userRole === "student" ? rollNumber : ""
        });

        const savedUser = await newUser.save();
        
        const userResponse = savedUser.toObject();
        delete userResponse.password;

        return res.status(201).json({
            message: "User registered successfully",
            payload: userResponse
        });
    } catch (error) {
       return res.status(500).json({message:error.message});
    }
});

// Route: Login
authApp.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ message: "Email and password are required" });
        }

        const user = await UserModel.findOne({ email });
        if (!user) {
            return res.status(401).json({ message: "Invalid email or password" });
        }

        const isMatch = await user.comparePassword(password);
        if (!isMatch) {
            return res.status(401).json({ message: "Invalid email or password" });
        }

        const token = jwt.sign(
            { id: user._id, role: user.role, email: user.email, name: user.name },
            process.env.JWT_SECRET || "default_exam_proctoring_dashboard_secret_key",
            { expiresIn: "1d" }
        );

        const isProduction = process.env.NODE_ENV === "production" || req.headers.origin?.includes("vercel.app");
        res.cookie("token", token, {
            httpOnly: true,
            secure: isProduction ? true : false,
            sameSite: isProduction ? "none" : "lax",
            maxAge: 24 * 60 * 60 * 1000 // 1 day
        });

        const userResponse = user.toObject();
        delete userResponse.password;

        return res.json({
            message: "Logged in successfully",
            user: userResponse
        });
    } catch (error) {
        return res.status(500).json({ message: error?.message || "Internal server error" });
    }
});

// Route: Logout
authApp.get("/logout", (req, res) => {
    const isProduction = process.env.NODE_ENV === "production" || req.headers.origin?.includes("vercel.app");
    res.clearCookie("token", {
        httpOnly: true,
        secure: isProduction ? true : false,
        sameSite: isProduction ? "none" : "lax"
    });
    return res.json({ message: "Logged out successfully" });
});

// Route: Profile (Utility)
authApp.get("/profile", VerifyToken, async (req, res) => {
    try {
        const user = await UserModel.findById(req.user.id).select("-password");
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }
        return res.json(user);
    } catch (error) {
        return res.status(500).json({ message: error?.message || "Internal server error" });
    }
});

// Route: Change password (first-time login)
authApp.put("/change-password", VerifyToken, async (req, res) => {
    try {
        const { newPassword } = req.body;
        if (!newPassword || newPassword.length < 6) {
            return res.status(400).json({ message: "New password is required and must be at least 6 characters long." });
        }

        const user = await UserModel.findById(req.user.id);
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        user.password = newPassword;
        user.isFirstLogin = false; // Reset first login flag
        await user.save();

        return res.json({ message: "Password updated successfully" });
    } catch (error) {
        return res.status(500).json({ message: error?.message || "Internal server error" });
    }
});