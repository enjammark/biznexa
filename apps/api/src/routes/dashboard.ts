import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";

export const dashboardRouter = Router();

const money = (value: unknown) => Number(value ?? 0).toFixed(3);

dashboardRouter.get("/summary", requireAuth, async (req, res) => {
  try {
    const now = new Date();
    const start = new Date(now);
    start.setDate(start.getDate() - 6);
    start.setHours(0, 0, 0, 0);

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
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return { key: date.toISOString().slice(0, 10), label: new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "Asia/Bahrain" }).format(date), revenue: 0, orders: 0 };
    });
    for (const sale of sales) {
      const key = sale.createdAt.toISOString().slice(0, 10);
      const day = days.find((entry) => entry.key === key);
      if (day) {
        day.revenue += Number(sale.total);
        day.orders += 1;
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
        chart: days.map((day) => ({ label: day.label, revenue: money(day.revenue), orders: day.orders })),
      },
    });
  } catch {
    res.status(503).json({ error: "Dashboard summary is temporarily unavailable." });
  }
});
