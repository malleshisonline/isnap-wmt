import bcrypt from "bcryptjs";
import { prisma } from "../config/db.js";

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Email and password are required.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: {
        sellerProfile: true,
        employeeProfile: true,
        managerProfile: true,
      },
    });

    // Use the same error for unknown users and incorrect passwords.
    if (!user || !user.passwordHash) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    const passwordMatches = await bcrypt.compare(
      password,
      user.passwordHash
    );

    if (!passwordMatches) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    if (user.accountStatus !== "ACTIVE") {
      return res.status(403).json({
        message: "Your account is not active.",
        accountStatus: user.accountStatus,
      });
    }

    if (!user.emailVerifiedAt) {
      return res.status(403).json({
        message: "Please verify your email before logging in.",
      });
    }

    // Ensure each role has its required profile.
    const profileExists = {
      ADMIN: true,
      SELLER: Boolean(user.sellerProfile),
      EMPLOYEE: Boolean(user.employeeProfile),
      MANAGER: Boolean(user.managerProfile),
    }[user.role];

    if (!profileExists) {
      return res.status(403).json({
        message: "Your account profile is not configured.",
      });
    }

    // Prevent session fixation by issuing a fresh session.
    req.session.regenerate((err) => {
      if (err) return next(err);

      req.session.userId = user.id;
      req.session.role = user.role;

      req.session.save((saveError) => {
        if (saveError) return next(saveError);

        return res.status(200).json({
          message: "Login successful.",
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            accountStatus: user.accountStatus,
          },
        });
      });
    });
  } catch (error) {
    next(error);
  }
};

export const logout = (req, res, next) => {
  if (!req.session) {
    return res.status(200).json({ message: "Logged out successfully." });
  }

  req.session.destroy((err) => {
    if (err) return next(err);

    res.clearCookie("isnap.sid", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });

    return res.status(200).json({
      message: "Logged out successfully.",
    });
  });
};

export const me = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.session.userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        accountStatus: true,
        emailVerifiedAt: true,
      },
    });

    if (!user || user.accountStatus !== "ACTIVE" || !user.emailVerifiedAt) {
      return req.session.destroy(() => {
        res.status(401).json({ message: "Please log in again." });
      });
    }

    res.json({ user });
  } catch (error) {
    next(error);
  }
};

