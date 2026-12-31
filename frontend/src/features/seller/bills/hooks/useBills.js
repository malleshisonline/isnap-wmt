import { useQuery } from "@tanstack/react-query";
import { useCheckout } from "../../onBoarding/hooks/usePayment";
import { getBills, startBillPayment, verifyBillPayment } from "../api/billsApi";

const BILLS = ["seller-bills"];

export const useBills = (options) => useQuery({ queryKey: BILLS, queryFn: getBills, ...options });

export const usePayBill = (bill) =>
  useCheckout({
    id: bill.id,
    start: () => startBillPayment(bill.id),
    verify: (result) => verifyBillPayment(bill.id, result),
    refresh: [BILLS],
    description: `Monthly bill ${bill.number}`,
  });
