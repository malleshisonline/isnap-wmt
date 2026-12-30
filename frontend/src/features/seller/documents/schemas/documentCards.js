import { Award, IdCard, Landmark, MapPin, UserRound } from "lucide-react";

// How each document looks on the page. Which documents exist comes from the API.
export const DOCUMENT_CARDS = {
  PAN_CARD: { icon: IdCard, hint: "Upload your PAN card for verification", numberLabel: "PAN Number", numberKey: "panNumber" },
  GST_CERTIFICATE: { icon: Award, hint: "Upload your GST certificate", numberLabel: "GSTIN", numberKey: "gstNumber" },
  BANK_PROOF: { icon: Landmark, title: "Bank account", hint: "Add your bank account details" },
  ADDRESS_PROOF: { icon: MapPin, hint: "Upload your address proof" },
  IDENTITY_PROOF: { icon: UserRound, hint: "Upload your identity proof" },
};

const MAX_MB = 5;
const TYPES = ["image/jpeg", "image/png", "application/pdf"];
export const ACCEPT = TYPES.join(",");

export const fileProblem = (file) => {
  if (!TYPES.includes(file.type)) return "Choose a JPG, PNG or PDF file.";
  if (file.size > MAX_MB * 1024 * 1024) return `The file must be ${MAX_MB} MB or smaller.`;
  return "";
};
