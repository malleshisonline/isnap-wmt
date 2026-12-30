// Documents are needed only from sellers who bought one of these services.
export const SERVICES_NEEDING_DOCUMENTS = ["BRAND_LAUNCH"];

// `kinds`: the proofs a seller may choose from.
export const DOCUMENTS = {
  PAN_CARD: { label: "PAN card" },
  GST_CERTIFICATE: { label: "GST certificate" },
  BANK_PROOF: { label: "Cancelled cheque or passbook" },
  ADDRESS_PROOF: {
    label: "Address proof",
    kinds: { ELECTRICITY_BILL: "Electricity bill", RENT_AGREEMENT: "Rent agreement", AADHAAR: "Aadhaar" },
  },
  IDENTITY_PROOF: {
    label: "Identity proof",
    kinds: { AADHAAR: "Aadhaar", PASSPORT: "Passport", DRIVING_LICENCE: "Driving licence", VOTER_ID: "Voter ID" },
  },
};

export const DOCUMENT_TYPES = Object.keys(DOCUMENTS);
