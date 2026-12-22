-- DropForeignKey
ALTER TABLE "Absence" DROP CONSTRAINT IF EXISTS "Absence_enrollmentId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Absence" DROP CONSTRAINT IF EXISTS "Absence_school_fkey";

-- DropForeignKey
ALTER TABLE "AcademicYear" DROP CONSTRAINT IF EXISTS "AcademicYear_school_fkey";

-- DropForeignKey
ALTER TABLE "AuditLog" DROP CONSTRAINT IF EXISTS "AuditLog_school_fkey";

-- DropForeignKey
ALTER TABLE "AuditLog" DROP CONSTRAINT IF EXISTS "AuditLog_userId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Book" DROP CONSTRAINT IF EXISTS "Book_school_fkey";

-- DropForeignKey
ALTER TABLE "CashClosure" DROP CONSTRAINT IF EXISTS "CashClosure_school_fkey";

-- DropForeignKey
ALTER TABLE "Charge" DROP CONSTRAINT IF EXISTS "Charge_enrollmentId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Charge" DROP CONSTRAINT IF EXISTS "Charge_school_fkey";

-- DropForeignKey
ALTER TABLE "ClassSubject" DROP CONSTRAINT IF EXISTS "ClassSubject_classroomId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "ClassSubject" DROP CONSTRAINT IF EXISTS "ClassSubject_school_fkey";

-- DropForeignKey
ALTER TABLE "ClassSubject" DROP CONSTRAINT IF EXISTS "ClassSubject_subjectId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "ClassSubject" DROP CONSTRAINT IF EXISTS "ClassSubject_teacherId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Classroom" DROP CONSTRAINT IF EXISTS "Classroom_headTeacherId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Classroom" DROP CONSTRAINT IF EXISTS "Classroom_levelId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Classroom" DROP CONSTRAINT IF EXISTS "Classroom_roomId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Classroom" DROP CONSTRAINT IF EXISTS "Classroom_school_fkey";

-- DropForeignKey
ALTER TABLE "Classroom" DROP CONSTRAINT IF EXISTS "Classroom_yearId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Discount" DROP CONSTRAINT IF EXISTS "Discount_enrollmentId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Discount" DROP CONSTRAINT IF EXISTS "Discount_school_fkey";

-- DropForeignKey
ALTER TABLE "Enrollment" DROP CONSTRAINT IF EXISTS "Enrollment_classroomId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Enrollment" DROP CONSTRAINT IF EXISTS "Enrollment_school_fkey";

-- DropForeignKey
ALTER TABLE "Enrollment" DROP CONSTRAINT IF EXISTS "Enrollment_studentId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Enrollment" DROP CONSTRAINT IF EXISTS "Enrollment_yearId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Evaluation" DROP CONSTRAINT IF EXISTS "Evaluation_classSubjectId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Evaluation" DROP CONSTRAINT IF EXISTS "Evaluation_school_fkey";

-- DropForeignKey
ALTER TABLE "Evaluation" DROP CONSTRAINT IF EXISTS "Evaluation_termId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Event" DROP CONSTRAINT IF EXISTS "Event_school_fkey";

-- DropForeignKey
ALTER TABLE "Exam" DROP CONSTRAINT IF EXISTS "Exam_classroomId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Exam" DROP CONSTRAINT IF EXISTS "Exam_evaluationId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Exam" DROP CONSTRAINT IF EXISTS "Exam_roomId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Exam" DROP CONSTRAINT IF EXISTS "Exam_school_fkey";

-- DropForeignKey
ALTER TABLE "Exam" DROP CONSTRAINT IF EXISTS "Exam_subjectId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Exam" DROP CONSTRAINT IF EXISTS "Exam_teacherId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Exam" DROP CONSTRAINT IF EXISTS "Exam_termId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Exam" DROP CONSTRAINT IF EXISTS "Exam_yearId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "ExamDocument" DROP CONSTRAINT IF EXISTS "ExamDocument_examId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "ExamDocument" DROP CONSTRAINT IF EXISTS "ExamDocument_school_fkey";

-- DropForeignKey
ALTER TABLE "Expense" DROP CONSTRAINT IF EXISTS "Expense_school_fkey";

-- DropForeignKey
ALTER TABLE "FeeItem" DROP CONSTRAINT IF EXISTS "FeeItem_school_fkey";

-- DropForeignKey
ALTER TABLE "FeeItem" DROP CONSTRAINT IF EXISTS "FeeItem_yearId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Grade" DROP CONSTRAINT IF EXISTS "Grade_enrollmentId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Grade" DROP CONSTRAINT IF EXISTS "Grade_evaluationId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Grade" DROP CONSTRAINT IF EXISTS "Grade_school_fkey";

-- DropForeignKey
ALTER TABLE "GradeChange" DROP CONSTRAINT IF EXISTS "GradeChange_enrollmentId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "GradeChange" DROP CONSTRAINT IF EXISTS "GradeChange_school_fkey";

-- DropForeignKey
ALTER TABLE "GradeLock" DROP CONSTRAINT IF EXISTS "GradeLock_classroomId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "GradeLock" DROP CONSTRAINT IF EXISTS "GradeLock_school_fkey";

-- DropForeignKey
ALTER TABLE "GradeLock" DROP CONSTRAINT IF EXISTS "GradeLock_termId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Guardian" DROP CONSTRAINT IF EXISTS "Guardian_school_fkey";

-- DropForeignKey
ALTER TABLE "ImportJob" DROP CONSTRAINT IF EXISTS "ImportJob_school_fkey";

-- DropForeignKey
ALTER TABLE "Installment" DROP CONSTRAINT IF EXISTS "Installment_enrollmentId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Installment" DROP CONSTRAINT IF EXISTS "Installment_school_fkey";

-- DropForeignKey
ALTER TABLE "Invoice" DROP CONSTRAINT IF EXISTS "Invoice_enrollmentId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Invoice" DROP CONSTRAINT IF EXISTS "Invoice_school_fkey";

-- DropForeignKey
ALTER TABLE "Lesson" DROP CONSTRAINT IF EXISTS "Lesson_classSubjectId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Lesson" DROP CONSTRAINT IF EXISTS "Lesson_classroomId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Lesson" DROP CONSTRAINT IF EXISTS "Lesson_roomId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Lesson" DROP CONSTRAINT IF EXISTS "Lesson_school_fkey";

-- DropForeignKey
ALTER TABLE "Lesson" DROP CONSTRAINT IF EXISTS "Lesson_slotId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Lesson" DROP CONSTRAINT IF EXISTS "Lesson_teacherId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Lesson" DROP CONSTRAINT IF EXISTS "Lesson_yearId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Level" DROP CONSTRAINT IF EXISTS "Level_school_fkey";

-- DropForeignKey
ALTER TABLE "Loan" DROP CONSTRAINT IF EXISTS "Loan_bookId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Loan" DROP CONSTRAINT IF EXISTS "Loan_school_fkey";

-- DropForeignKey
ALTER TABLE "Loan" DROP CONSTRAINT IF EXISTS "Loan_studentId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Notification" DROP CONSTRAINT IF EXISTS "Notification_school_fkey";

-- DropForeignKey
ALTER TABLE "Notification" DROP CONSTRAINT IF EXISTS "Notification_userId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Payment" DROP CONSTRAINT IF EXISTS "Payment_enrollmentId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Payment" DROP CONSTRAINT IF EXISTS "Payment_school_fkey";

-- DropForeignKey
ALTER TABLE "Room" DROP CONSTRAINT IF EXISTS "Room_school_fkey";

-- DropForeignKey
ALTER TABLE "Sequence" DROP CONSTRAINT IF EXISTS "Sequence_school_fkey";

-- DropForeignKey
ALTER TABLE "ServiceEnrollment" DROP CONSTRAINT IF EXISTS "ServiceEnrollment_school_fkey";

-- DropForeignKey
ALTER TABLE "ServiceEnrollment" DROP CONSTRAINT IF EXISTS "ServiceEnrollment_studentId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Setting" DROP CONSTRAINT IF EXISTS "Setting_school_fkey";

-- DropForeignKey
ALTER TABLE "SmsOutbox" DROP CONSTRAINT IF EXISTS "SmsOutbox_absenceId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "SmsOutbox" DROP CONSTRAINT IF EXISTS "SmsOutbox_guardianId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "SmsOutbox" DROP CONSTRAINT IF EXISTS "SmsOutbox_school_fkey";

-- DropForeignKey
ALTER TABLE "Staff" DROP CONSTRAINT IF EXISTS "Staff_school_fkey";

-- DropForeignKey
ALTER TABLE "Student" DROP CONSTRAINT IF EXISTS "Student_school_fkey";

-- DropForeignKey
ALTER TABLE "StudentGuardian" DROP CONSTRAINT IF EXISTS "StudentGuardian_guardianId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "StudentGuardian" DROP CONSTRAINT IF EXISTS "StudentGuardian_school_fkey";

-- DropForeignKey
ALTER TABLE "StudentGuardian" DROP CONSTRAINT IF EXISTS "StudentGuardian_studentId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Subject" DROP CONSTRAINT IF EXISTS "Subject_school_fkey";

-- DropForeignKey
ALTER TABLE "SubjectAppreciation" DROP CONSTRAINT IF EXISTS "SubjectAppreciation_classSubjectId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "SubjectAppreciation" DROP CONSTRAINT IF EXISTS "SubjectAppreciation_enrollmentId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "SubjectAppreciation" DROP CONSTRAINT IF EXISTS "SubjectAppreciation_school_fkey";

-- DropForeignKey
ALTER TABLE "SubjectAppreciation" DROP CONSTRAINT IF EXISTS "SubjectAppreciation_termId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Teacher" DROP CONSTRAINT IF EXISTS "Teacher_school_fkey";

-- DropForeignKey
ALTER TABLE "Term" DROP CONSTRAINT IF EXISTS "Term_school_fkey";

-- DropForeignKey
ALTER TABLE "Term" DROP CONSTRAINT IF EXISTS "Term_yearId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "TermReport" DROP CONSTRAINT IF EXISTS "TermReport_enrollmentId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "TermReport" DROP CONSTRAINT IF EXISTS "TermReport_school_fkey";

-- DropForeignKey
ALTER TABLE "TermReport" DROP CONSTRAINT IF EXISTS "TermReport_termId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "TimeSlot" DROP CONSTRAINT IF EXISTS "TimeSlot_school_fkey";

-- DropForeignKey
ALTER TABLE "User" DROP CONSTRAINT IF EXISTS "User_guardianId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "User" DROP CONSTRAINT IF EXISTS "User_school_fkey";

-- DropForeignKey
ALTER TABLE "User" DROP CONSTRAINT IF EXISTS "User_studentId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "User" DROP CONSTRAINT IF EXISTS "User_teacherId_tenant_fkey";

-- AlterTable
ALTER TABLE "Absence" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "AcademicYear" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "AuditLog" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Book" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "CashClosure" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Charge" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "ClassSubject" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Classroom" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Discount" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Enrollment" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Evaluation" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Event" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Exam" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "ExamDocument" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Expense" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "FeeItem" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Grade" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "GradeChange" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "GradeLock" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Guardian" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "ImportJob" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Installment" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Invoice" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Lesson" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Level" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Loan" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Notification" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Payment" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Room" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Sequence" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "ServiceEnrollment" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Setting" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "SmsOutbox" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Staff" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Student" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "StudentGuardian" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Subject" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "SubjectAppreciation" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Teacher" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "Term" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "TermReport" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "TimeSlot" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);

-- AlterTable
ALTER TABLE "User" ALTER COLUMN "schoolId" SET DEFAULT NULLIF(current_setting('app.school_id'::text, true), ''::text);
