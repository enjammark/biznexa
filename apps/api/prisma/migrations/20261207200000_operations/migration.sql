CREATE TABLE "Expense" (
 "id" TEXT NOT NULL, "description" VARCHAR(200) NOT NULL, "category" VARCHAR(80) NOT NULL,
 "amount" DECIMAL(12,3) NOT NULL, "currency" VARCHAR(3) NOT NULL DEFAULT 'BHD', "expenseDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "reference" VARCHAR(120), "notes" VARCHAR(500), "createdById" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "Expense_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Expense_expenseDate_idx" ON "Expense"("expenseDate");
CREATE INDEX "Expense_category_expenseDate_idx" ON "Expense"("category","expenseDate");
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE TABLE "Attendance" (
 "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "checkIn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "checkOut" TIMESTAMP(3), "notes" VARCHAR(240), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "Attendance_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Attendance_userId_checkIn_idx" ON "Attendance"("userId","checkIn");
CREATE INDEX "Attendance_checkOut_idx" ON "Attendance"("checkOut");
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE TABLE "WorkTask" (
 "id" TEXT NOT NULL, "title" VARCHAR(180) NOT NULL, "description" VARCHAR(1000), "status" VARCHAR(20) NOT NULL DEFAULT 'OPEN', "priority" VARCHAR(20) NOT NULL DEFAULT 'NORMAL', "dueDate" TIMESTAMP(3), "createdById" TEXT NOT NULL, "assigneeId" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "WorkTask_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "WorkTask_status_dueDate_idx" ON "WorkTask"("status","dueDate");
CREATE INDEX "WorkTask_assigneeId_status_idx" ON "WorkTask"("assigneeId","status");
ALTER TABLE "WorkTask" ADD CONSTRAINT "WorkTask_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "WorkTask" ADD CONSTRAINT "WorkTask_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
