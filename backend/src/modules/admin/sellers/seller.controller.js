import * as sellerService from "./seller.service.js";

// `access` = who is asking and with which scope (set by requirePermission).
const accessOf = (req) => ({ user: req.user, scope: req.scope });

const handleError = (error, res, next) => {
  if (error.status) {
    return res.status(error.status).json({ message: error.message });
  }

  if (error.code === "P2002") {
    return res.status(409).json({
      message: "A seller with this email or GST number already exists.",
    });
  }

  return next(error);
};

export const createSeller = async (req, res, next) => {
  try {
    const { user, invitationEmailSent } = await sellerService.createSeller(
      req.validated.body,
      req.file,
      accessOf(req),
    );

    return res.status(201).json({
      message: invitationEmailSent
        ? "Seller created. Invitation email sent."
        : "Seller created, but the invitation email could not be sent. Resend it after fixing the email configuration.",
      invitationEmailSent,
      seller: {
        id: user.id,
        name: user.name,
        email: user.email,
        accountStatus: user.accountStatus,
      },
    });
  } catch (error) {
    handleError(error, res, next);
  }
};

export const listSellers = async (req, res, next) => {
  try {
    const data = await sellerService.listSellers(req.validated.query, accessOf(req));
    return res.json(data);
  } catch (error) {
    handleError(error, res, next);
  }
};

export const getSeller = async (req, res, next) => {
  try {
    const seller = await sellerService.getSellerById(req.params.id, accessOf(req));
    return res.json({ seller });
  } catch (error) {
    handleError(error, res, next);
  }
};

export const updateSeller = async (req, res, next) => {
  try {
    if (!Object.keys(req.validated.body).length && !req.file) {
      return res
        .status(400)
        .json({ message: "Provide at least one field to update." });
    }

    const seller = await sellerService.updateSeller(
      req.params.id,
      req.validated.body,
      req.file,
      accessOf(req),
    );
    return res.json({ message: "Seller updated successfully.", seller });
  } catch (error) {
    handleError(error, res, next);
  }
};

export const updateSellerStatus = async (req, res, next) => {
  try {
    const result = await sellerService.updateSellerStatus(
      req.params.id,
      req.validated.body.accountStatus,
      accessOf(req),
    );
    return res.json({ message: "Seller status updated.", ...result });
  } catch (error) {
    handleError(error, res, next);
  }
};

export const deleteSeller = async (req, res, next) => {
  try {
    await sellerService.deleteSeller(req.params.id, accessOf(req));
    return res.json({ message: "Seller deleted successfully." });
  } catch (error) {
    handleError(error, res, next);
  }
};
