import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { dashboardRateLimit } from "../middleware/dashboard-rate-limit.js";

export const dashboardRouter = Router();
dashboardRouter.use(dashboardRateLimit);

const money = (value: unknown) => Number(value ?? 0).toFixed(3);

function bahrainDateKey(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bahrain",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

dashboardRouter.get("/summary", requireAuth, async (req, res) => {
  try {
    const now = new Date();
    const [year, month, day] = bahrainDateKey(now).split("-").map(Number);
    // Bahrain is UTC+3 year-round; start at midnight Bahrain time, six days ago.
    const start = new Date(Date.UTC(year, month - 1, day) - 3 * 60 * 60 * 1000 - 6 * 24 * 60 * 60 * 1000);

    const salesWhere = req.authUser!.role === "OWNER" || req.authUser!.role === "ADMIN" || req.authUser!.role === "MANAGER"
      ? { status: "COMPLETED" as const }
      : { status: "COMPLETED" as const, cashierId: req.authUser!.id };

    const [sales, productCount, customerCount, stockLevels] = await Promise.all([
      prisma.sale.findMany({
        where: { ...salesWhere, createdAt: { gte: start, lte: now } },
        select: { total: true, createdAt: true },
        orderBy: { createdAt: "asc" },
      }),
      prisma.product.count({ where: { active: true } }),
      prisma.customer.count(),
      prisma.product.findMany({ where: { active: true }, select: { stock: true, reorderAt: true } }),
    ]);
    const lowStockCount = stockLevels.filter((product) => product.stock <= product.reorderAt).length;

    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(Date.UTC(year, month - 1, day - 6 + index));
      return {
        key: date.toISOString().slice(0, 10),
        label: new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "Asia/Bahrain" }).format(date),
        revenue: 0,
        orders: 0,
      };
    });
    for (const sale of sales) {
      const key = bahrainDateKey(sale.createdAt);
      const chartDay = days.find((entry) => entry.key === key);
      if (chartDay) {
        chartDay.revenue += Number(sale.total);
        chartDay.orders += 1;
      }
    }

    const revenue = sales.reduce((sum, sale) => sum + Number(sale.total), 0);
    res.json({
      data: {
        revenue: money(revenue),
        orders: sales.length,
        products: productCount,
        customers: customerCount,
        lowStock: lowStockCount,
        currency: process.env.DEFAULT_CURRENCY ?? "BHD",
        chart: days.map((chartDay) => ({ label: chartDay.label, revenue: money(chartDay.revenue), orders: chartDay.orders })),
      },
    });
  } catch {
    res.status(503).json({ error: "Dashboard summary is temporarily unavailable." });
  }
});
