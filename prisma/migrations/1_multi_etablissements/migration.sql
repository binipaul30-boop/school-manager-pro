-- Passage au multi-établissements. Les données existantes sont rattachées à l'établissement « school_initial » :
-- la valeur par défaut de schoolId lit app.school_id, ce qui remplit les lignes déjà présentes.
SELECT set_config('app.school_id', 'school_initial', false);

-- CreateEnum
CREATE TYPE "SchoolStatus" AS ENUM ('ACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "SubStatus" AS ENUM ('TRIAL', 'ACTIVE');

-- CreateEnum
CREATE TYPE "SubPaymentStatus" AS ENUM ('PENDING', 'PAID', 'FAILED');

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'SUPER_ADMIN';

-- DropIndex
DROP INDEX "AcademicYear_label_key";

-- DropIndex
DROP INDEX "Level_code_key";

-- DropIndex
DROP INDEX "Level_rank_key";

-- DropIndex
DROP INDEX "Room_code_key";

-- DropIndex
DROP INDEX "Student_matricule_key";

-- DropIndex
DROP INDEX "Teacher_matricule_key";

-- DropIndex
DROP INDEX "Staff_matricule_key";

-- DropIndex
DROP INDEX "Subject_name_key";

-- DropIndex
DROP INDEX "Payment_receiptNo_key";

-- DropIndex
DROP INDEX "CashClosure_date_key";

-- DropIndex
DROP INDEX "Invoice_number_key";

-- DropIndex
DROP INDEX "TimeSlot_position_key";

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "schoolId" TEXT DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "AcademicYear" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Level" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Room" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Classroom" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Student" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Guardian" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "StudentGuardian" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Enrollment" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Teacher" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Staff" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Subject" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "ClassSubject" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Term" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "GradeLock" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Evaluation" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Grade" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "TermReport" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Absence" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "FeeItem" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Charge" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Installment" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Discount" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Expense" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Sequence" DROP CONSTRAINT "Sequence_pkey",
ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text),
ADD CONSTRAINT "Sequence_pkey" PRIMARY KEY ("schoolId", "key");

-- AlterTable
ALTER TABLE "AuditLog" ADD COLUMN     "schoolId" TEXT DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "SubjectAppreciation" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "GradeChange" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Setting" DROP CONSTRAINT "Setting_pkey",
ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text),
ADD CONSTRAINT "Setting_pkey" PRIMARY KEY ("schoolId", "key");

-- AlterTable
ALTER TABLE "Exam" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "ExamDocument" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "CashClosure" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Invoice" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Notification" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "SmsOutbox" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "ImportJob" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "TimeSlot" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Lesson" ADD COLUMN     "schoolId" TEXT NOT NULL DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- CreateTable
CREATE TABLE "School" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "logoPath" TEXT,
    "primaryColor" TEXT NOT NULL DEFAULT '#0f2a4a',
    "secondaryColor" TEXT NOT NULL DEFAULT '#38bdf8',
    "address" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "status" "SchoolStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "School_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Plan" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "priceMonthly" INTEGER NOT NULL,
    "features" TEXT[],
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Subscription" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "status" "SubStatus" NOT NULL DEFAULT 'TRIAL',
    "currentPeriodEnd" TIMESTAMP(3) NOT NULL,
    "graceDays" INTEGER NOT NULL DEFAULT 7,

    CONSTRAINT "Subscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SubscriptionPayment" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "months" INTEGER NOT NULL,
    "amount" INTEGER NOT NULL,
    "reference" TEXT NOT NULL,
    "providerEventId" TEXT,
    "status" "SubPaymentStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidAt" TIMESTAMP(3),

    CONSTRAINT "SubscriptionPayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SubscriptionInvoice" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SubscriptionInvoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlatformSequence" (
    "key" TEXT NOT NULL,
    "value" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PlatformSequence_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "ip" TEXT,
    "userAgent" TEXT,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoginAttempt" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "ip" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoginAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "School_code_key" ON "School"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Plan_code_key" ON "Plan"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Subscription_schoolId_key" ON "Subscription"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionPayment_reference_key" ON "SubscriptionPayment"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionPayment_providerEventId_key" ON "SubscriptionPayment"("providerEventId");

-- CreateIndex
CREATE INDEX "SubscriptionPayment_schoolId_idx" ON "SubscriptionPayment"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionInvoice_number_key" ON "SubscriptionInvoice"("number");

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionInvoice_paymentId_key" ON "SubscriptionInvoice"("paymentId");

-- CreateIndex
CREATE INDEX "SubscriptionInvoice_schoolId_idx" ON "SubscriptionInvoice"("schoolId");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "LoginAttempt_email_createdAt_idx" ON "LoginAttempt"("email", "createdAt");

-- CreateIndex
CREATE INDEX "LoginAttempt_ip_createdAt_idx" ON "LoginAttempt"("ip", "createdAt");

-- CreateIndex
CREATE INDEX "User_schoolId_idx" ON "User"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "User_id_schoolId_key" ON "User"("id", "schoolId");

-- CreateIndex
CREATE INDEX "AcademicYear_schoolId_idx" ON "AcademicYear"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "AcademicYear_schoolId_label_key" ON "AcademicYear"("schoolId", "label");

-- CreateIndex
CREATE UNIQUE INDEX "AcademicYear_id_schoolId_key" ON "AcademicYear"("id", "schoolId");

-- CreateIndex
CREATE INDEX "Level_schoolId_idx" ON "Level"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "Level_schoolId_code_key" ON "Level"("schoolId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "Level_schoolId_rank_key" ON "Level"("schoolId", "rank");

-- CreateIndex
CREATE UNIQUE INDEX "Level_id_schoolId_key" ON "Level"("id", "schoolId");

-- CreateIndex
CREATE INDEX "Room_schoolId_idx" ON "Room"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "Room_schoolId_code_key" ON "Room"("schoolId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "Room_id_schoolId_key" ON "Room"("id", "schoolId");

-- CreateIndex
CREATE INDEX "Classroom_schoolId_idx" ON "Classroom"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "Classroom_id_schoolId_key" ON "Classroom"("id", "schoolId");

-- CreateIndex
CREATE INDEX "Student_schoolId_idx" ON "Student"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "Student_schoolId_matricule_key" ON "Student"("schoolId", "matricule");

-- CreateIndex
CREATE UNIQUE INDEX "Student_id_schoolId_key" ON "Student"("id", "schoolId");

-- CreateIndex
CREATE INDEX "Guardian_schoolId_idx" ON "Guardian"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "Guardian_id_schoolId_key" ON "Guardian"("id", "schoolId");

-- CreateIndex
CREATE INDEX "StudentGuardian_schoolId_idx" ON "StudentGuardian"("schoolId");

-- CreateIndex
CREATE INDEX "Enrollment_schoolId_idx" ON "Enrollment"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "Enrollment_id_schoolId_key" ON "Enrollment"("id", "schoolId");

-- CreateIndex
CREATE INDEX "Teacher_schoolId_idx" ON "Teacher"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "Teacher_schoolId_matricule_key" ON "Teacher"("schoolId", "matricule");

-- CreateIndex
CREATE UNIQUE INDEX "Teacher_id_schoolId_key" ON "Teacher"("id", "schoolId");

-- CreateIndex
CREATE INDEX "Staff_schoolId_idx" ON "Staff"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "Staff_schoolId_matricule_key" ON "Staff"("schoolId", "matricule");

-- CreateIndex
CREATE UNIQUE INDEX "Staff_id_schoolId_key" ON "Staff"("id", "schoolId");

-- CreateIndex
CREATE INDEX "Subject_schoolId_idx" ON "Subject"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "Subject_schoolId_name_key" ON "Subject"("schoolId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Subject_id_schoolId_key" ON "Subject"("id", "schoolId");

-- CreateIndex
CREATE INDEX "ClassSubject_schoolId_idx" ON "ClassSubject"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "ClassSubject_id_schoolId_key" ON "ClassSubject"("id", "schoolId");

-- CreateIndex
CREATE INDEX "Term_schoolId_idx" ON "Term"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "Term_id_schoolId_key" ON "Term"("id", "schoolId");

-- CreateIndex
CREATE INDEX "GradeLock_schoolId_idx" ON "GradeLock"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "GradeLock_id_schoolId_key" ON "GradeLock"("id", "schoolId");

-- CreateIndex
CREATE INDEX "Evaluation_schoolId_idx" ON "Evaluation"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "Evaluation_id_schoolId_key" ON "Evaluation"("id", "schoolId");

-- CreateIndex
CREATE INDEX "Grade_schoolId_idx" ON "Grade"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "Grade_id_schoolId_key" ON "Grade"("id", "schoolId");

-- CreateIndex
CREATE INDEX "TermReport_schoolId_idx" ON "TermReport"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "TermReport_id_schoolId_key" ON "TermReport"("id", "schoolId");

-- CreateIndex
CREATE INDEX "Absence_schoolId_idx" ON "Absence"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "Absence_id_schoolId_key" ON "Absence"("id", "schoolId");

-- CreateIndex
CREATE INDEX "FeeItem_schoolId_idx" ON "FeeItem"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "FeeItem_id_schoolId_key" ON "FeeItem"("id", "schoolId");

-- CreateIndex
CREATE INDEX "Charge_schoolId_idx" ON "Charge"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "Charge_id_schoolId_key" ON "Charge"("id", "schoolId");

-- CreateIndex
CREATE INDEX "Installment_schoolId_idx" ON "Installment"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "Installment_id_schoolId_key" ON "Installment"("id", "schoolId");

-- CreateIndex
CREATE INDEX "Discount_schoolId_idx" ON "Discount"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "Discount_id_schoolId_key" ON "Discount"("id", "schoolId");

-- CreateIndex
CREATE INDEX "Payment_schoolId_idx" ON "Payment"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_schoolId_receiptNo_key" ON "Payment"("schoolId", "receiptNo");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_id_schoolId_key" ON "Payment"("id", "schoolId");

-- CreateIndex
CREATE INDEX "Expense_schoolId_idx" ON "Expense"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "Expense_id_schoolId_key" ON "Expense"("id", "schoolId");

-- CreateIndex
CREATE INDEX "Sequence_schoolId_idx" ON "Sequence"("schoolId");

-- CreateIndex
CREATE INDEX "AuditLog_schoolId_idx" ON "AuditLog"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "AuditLog_id_schoolId_key" ON "AuditLog"("id", "schoolId");

-- CreateIndex
CREATE INDEX "SubjectAppreciation_schoolId_idx" ON "SubjectAppreciation"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "SubjectAppreciation_id_schoolId_key" ON "SubjectAppreciation"("id", "schoolId");

-- CreateIndex
CREATE INDEX "GradeChange_schoolId_idx" ON "GradeChange"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "GradeChange_id_schoolId_key" ON "GradeChange"("id", "schoolId");

-- CreateIndex
CREATE INDEX "Setting_schoolId_idx" ON "Setting"("schoolId");

-- CreateIndex
CREATE INDEX "Exam_schoolId_idx" ON "Exam"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "Exam_id_schoolId_key" ON "Exam"("id", "schoolId");

-- CreateIndex
CREATE INDEX "ExamDocument_schoolId_idx" ON "ExamDocument"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "ExamDocument_id_schoolId_key" ON "ExamDocument"("id", "schoolId");

-- CreateIndex
CREATE INDEX "CashClosure_schoolId_idx" ON "CashClosure"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "CashClosure_schoolId_date_key" ON "CashClosure"("schoolId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "CashClosure_id_schoolId_key" ON "CashClosure"("id", "schoolId");

-- CreateIndex
CREATE INDEX "Invoice_schoolId_idx" ON "Invoice"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_schoolId_number_key" ON "Invoice"("schoolId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_id_schoolId_key" ON "Invoice"("id", "schoolId");

-- CreateIndex
CREATE INDEX "Notification_schoolId_idx" ON "Notification"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "Notification_id_schoolId_key" ON "Notification"("id", "schoolId");

-- CreateIndex
CREATE INDEX "SmsOutbox_schoolId_idx" ON "SmsOutbox"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "SmsOutbox_id_schoolId_key" ON "SmsOutbox"("id", "schoolId");

-- CreateIndex
CREATE INDEX "ImportJob_schoolId_idx" ON "ImportJob"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "ImportJob_id_schoolId_key" ON "ImportJob"("id", "schoolId");

-- CreateIndex
CREATE INDEX "TimeSlot_schoolId_idx" ON "TimeSlot"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "TimeSlot_schoolId_position_key" ON "TimeSlot"("schoolId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "TimeSlot_id_schoolId_key" ON "TimeSlot"("id", "schoolId");

-- CreateIndex
CREATE INDEX "Lesson_schoolId_idx" ON "Lesson"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "Lesson_id_schoolId_key" ON "Lesson"("id", "schoolId");

-- AddForeignKey
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_planId_fkey" FOREIGN KEY ("planId") REFERENCES "Plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionPayment" ADD CONSTRAINT "SubscriptionPayment_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionPayment" ADD CONSTRAINT "SubscriptionPayment_planId_fkey" FOREIGN KEY ("planId") REFERENCES "Plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionInvoice" ADD CONSTRAINT "SubscriptionInvoice_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "SubscriptionPayment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Forfaits (prix indicatifs, modifiables dans /plateforme/forfaits)
INSERT INTO "Plan" ("id","code","name","priceMonthly","features") VALUES
 ('plan_starter','STARTER','Starter',15000,ARRAY['teachers','grades','reports','absences']),
 ('plan_pro','PRO','Pro',30000,ARRAY['teachers','grades','reports','absences','staff','finance','import','schedule']),
 ('plan_premium','PREMIUM','Premium',50000,ARRAY['teachers','grades','reports','absences','staff','finance','import','schedule','exams','examDocs']);

-- Uniquement si la base contenait déjà des comptes : création du premier établissement (Premium, 90 jours)
INSERT INTO "School" ("id","code","name")
 SELECT 'school_initial','ECOLE-1', COALESCE((SELECT "value" FROM "Setting" WHERE "key"='school.name' AND "schoolId"='school_initial'),'Mon établissement')
 WHERE EXISTS (SELECT 1 FROM "User");
INSERT INTO "Subscription" ("id","schoolId","planId","status","currentPeriodEnd")
 SELECT 'sub_initial','school_initial','plan_premium','TRIAL', now() + interval '90 days'
 WHERE EXISTS (SELECT 1 FROM "School" WHERE "id"='school_initial');

SELECT set_config('app.school_id', '', false);
