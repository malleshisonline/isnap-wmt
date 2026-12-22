import {
  requestPasswordReset,
  resetPassword as resetPasswordService,
} from "../../../services/password-reset.service.js";
import { getCurrentUserService, loginService } from "./auth.service.js";
import {
  getEffectivePermissions,
  toModuleList,
  toPermissionList,
} from "../../../core/permissions.js";

// What the user may do: the sidebar and page guards read this. Login and /auth/me return
// the same object so the frontend can build the menu straight after login.
const accessFor = async (principal) => {
  const access = await getEffectivePermissions(principal);
  return {
    role: access.role,
    isAdmin: access.isAdmin,
    permissions: toPermissionList(access.permissions),
    modules: toModuleList(access.permissions),
  };
};

export const login = async (req, res, next) => {
  try {
    const { user, principal } = await loginService(req.body);
    const access = await accessFor(principal);

    // New session on login prevents session fixation.
    req.session.regenerate((err) => {
      if (err) return next(err);

      req.session.userId = user.id;
      req.session.role = user.role;

      req.session.save((saveError) => {
        if (saveError) return next(saveError);
        res.status(200).json({ message: "Login successful.", user, access });
      });
    });
  } catch (error) {
    if (error.statusCode) {
      return res
        .status(error.statusCode)
        .json({ message: error.message, ...error.details });
    }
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
    res.status(200).json({ message: "Logged out successfully." });
  });
};

export const me = async (req, res, next) => {
  try {
    const user = await getCurrentUserService(req.session.userId);

    if (!user) {
      return req.session.destroy(() => {
        res.status(401).json({ message: "Please log in again." });
      });
    }

    res.json({ user, access: await accessFor(req.user) });
  } catch (error) {
    next(error);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    await requestPasswordReset(req.body.email);

    res.status(200).json({
      message:
        "If an eligible account exists for that email, a password reset link will be sent.",
    });
  } catch (error) {
    next(error);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    await resetPasswordService(req.body);

    res.status(200).json({
      message:
        "Password reset successfully. Please log in with your new password.",
    });
  } catch (error) {
    if (error.status === 400) {
      return res.status(400).json({ message: error.message });
    }
    next(error);
  }
};