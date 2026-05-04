import { Router, type IRouter } from "express";
import healthRouter from "./health";
import campaignsRouter from "./campaigns";
import instagramRouter from "./instagram";
import dashboardRouter from "./dashboard";
import aiRouter from "./ai";
import linksRouter from "./links";
import subscriptionsRouter from "./subscriptions";
import webhooksRouter from "./webhooks";
import debugRouter from "./debug";
import authMetaRouter from "./auth-meta";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/campaigns", campaignsRouter);
router.use("/instagram", instagramRouter);
router.use("/dashboard", dashboardRouter);
router.use("/ai", aiRouter);
router.use("/links", linksRouter);
router.use("/subscriptions", subscriptionsRouter);
router.use("/webhooks", webhooksRouter);
router.use("/debug", debugRouter);
router.use("/auth/meta", authMetaRouter);

export default router;
