// "+919520134520" and "9520134520" -> "+91 95201 34520"; other numbers stay as saved
export const formatPhone = (phone = "") => {
  const match = phone.match(/^(?:\+91)?(\d{5})(\d{5})$/);
  return match ? `+91 ${match[1]} ${match[2]}` : phone;
};
