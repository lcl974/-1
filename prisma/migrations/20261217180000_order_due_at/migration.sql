-- 阶段 8：订单要求送达时间（用于超时提醒）
ALTER TABLE "Order" ADD COLUMN "dueAt" DATETIME;
