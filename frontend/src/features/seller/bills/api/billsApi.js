import { api } from "../../../../lib/axios";
import { checkoutSchema } from "../../onBoarding/schemas/paymentSchema";
import { billsSchema } from "../schemas/billSchema";

const URL = "/seller-portal/bills";

export const getBills = async () => billsSchema.parse((await api.get(URL)).data.data.bills);

export const startBillPayment = async (id) =>
  checkoutSchema.parse((await api.post(`${URL}/${id}/pay`)).data.data);

export const verifyBillPayment = async (id, result) =>
  (await api.post(`${URL}/${id}/verify`, result)).data.data;
