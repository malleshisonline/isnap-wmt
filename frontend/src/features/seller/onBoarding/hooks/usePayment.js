import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { getPayment, startPayment, verifyPayment } from "../api/paymentApi";
import { clearResult, loadCheckout, loadResult, openCheckout, saveResult } from "../api/razorpayCheckout";

const PAYMENT = ["onboarding-payment"];
const CHECK_EVERY_MS = 5000;
const MAX_CHECKS = 10; // the API allows 30 payment requests in 15 minutes

export const usePayment = () => useQuery({ queryKey: PAYMENT, queryFn: getPayment, retry: false });

// The API gave a final "no". Anything else (offline, 5xx, session expired, rate limit) can be checked again.
const isRejected = (error) => [400, 402, 404, 409].includes(error?.response?.status);

// Pays one thing with Razorpay: the onboarding amount or a monthly bill.
// id: unique name of what is paid. start and verify: its API calls. refresh: query keys to reload afterwards.
// Returns pay (opens the popup) and confirm (asks the API whether the money arrived).
export const useCheckout = ({ id, start, verify, refresh, description }) => {
  const queryClient = useQueryClient();
  const reload = () => Promise.all(refresh.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
  const [result, setResult] = useState(() => loadResult(id)); // left over when the page was refreshed too early

  const confirm = useQuery({
    queryKey: ["payment-confirm", id, result?.razorpay_payment_id],
    enabled: Boolean(result),
    queryFn: async () => {
      try {
        const data = await verify(result);
        if (data.confirmed) {
          clearResult(id);
          await reload();
        }
        return data;
      } catch (error) {
        if (isRejected(error)) clearResult(id);
        throw error;
      }
    },
    retry: (count, error) => count < 2 && (!error.response || error.response.status >= 500),
    refetchInterval: ({ state }) =>
      state.data?.confirmed === false && state.dataUpdateCount < MAX_CHECKS ? CHECK_EVERY_MS : false,
    // Sellers often switch to their bank or UPI app here, which hides this tab
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: false,
    staleTime: Infinity,
  });

  const pay = useMutation({
    mutationFn: async () => {
      const [checkout] = await Promise.all([start(), loadCheckout()]);
      return openCheckout(checkout, description);
    },
    onSuccess: (data) => {
      saveResult(id, data);
      setResult(data);
    },
    // For example "already paid" from another tab: show the real state
    onError: (error) => {
      if (error.response?.status === 409) reload();
    },
  });

  const rejected = isRejected(confirm.error);
  return {
    pay,
    confirm,
    rejected,
    // Paid, but not confirmed yet: the Pay button must stay hidden
    confirming: Boolean(result) && !rejected && !confirm.data?.confirmed,
    confirmed: confirm.data?.confirmed === true,
  };
};

export const usePayNow = () =>
  useCheckout({
    id: "onboarding",
    start: startPayment,
    verify: verifyPayment,
    refresh: [PAYMENT, ["onboarding-me"]],
    description: "Onboarding payment",
  });
