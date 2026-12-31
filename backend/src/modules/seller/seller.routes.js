import { Router } from "express";
import sellerOnboardingRouter from "../seller/onboarding/onboarding.routes.js";
import sellerAuthRouter from "./auth/auth.routes.js";
import sellerBusinessDetailsRouter from "./profile/businessDetails.routes.js";
import sellerTasksRouter from "./tasks/tasks.routes.js";
import billsRouter from "./bills/bills.routes.js";
import sellerDocumentsRouter from "./documents/documents.routes.js";
import sellerProductsRouter from "./products/products.routes.js";
import staffRouter from "./staff/staff.routes.js";  


const SellerPortalRouter = Router();

SellerPortalRouter.use("/create", staffRouter);
SellerPortalRouter.use("/onboarding", sellerOnboardingRouter);
SellerPortalRouter.use("/auth", sellerAuthRouter);
SellerPortalRouter.use("/profile", sellerBusinessDetailsRouter);
SellerPortalRouter.use("/tasks", sellerTasksRouter);
SellerPortalRouter.use("/bills", billsRouter);
SellerPortalRouter.use("/documents", sellerDocumentsRouter);
SellerPortalRouter.use("/products", sellerProductsRouter);


export default SellerPortalRouter;
