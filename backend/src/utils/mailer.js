// mailer.js  (stub: replace the console.log with your email service)
export const sendSellerInvite = async (email, businessName, token) => {
  const link = `${process.env.FRONTEND_URL}/seller/set-password?token=${token}`;
  console.log(`[INVITE] To: ${email} | ${businessName} | ${link}`);
  // TODO: send a real email here
};