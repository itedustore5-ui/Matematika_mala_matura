import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import quizRouter from "./quiz";
import examsRouter from "./exams";
import workPhotoRouter from "./work-photo";
import adminRouter from "./admin";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(quizRouter);
router.use(examsRouter);
router.use(workPhotoRouter);
router.use(adminRouter);

export default router;
