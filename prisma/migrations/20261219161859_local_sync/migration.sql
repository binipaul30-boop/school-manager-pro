-- DropForeignKey
ALTER TABLE "Absence" DROP CONSTRAINT "Absence_enrollmentId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Absence" DROP CONSTRAINT "Absence_school_fkey";

-- DropForeignKey
ALTER TABLE "AcademicYear" DROP CONSTRAINT "AcademicYear_school_fkey";

-- DropForeignKey
ALTER TABLE "AuditLog" DROP CONSTRAINT "AuditLog_school_fkey";

-- DropForeignKey
ALTER TABLE "AuditLog" DROP CONSTRAINT "AuditLog_userId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Book" DROP CONSTRAINT "Book_school_fkey";

-- DropForeignKey
ALTER TABLE "CashClosure" DROP CONSTRAINT "CashClosure_school_fkey";

-- DropForeignKey
ALTER TABLE "Charge" DROP CONSTRAINT "Charge_enrollmentId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Charge" DROP CONSTRAINT "Charge_school_fkey";

-- DropForeignKey
ALTER TABLE "ClassSubject" DROP CONSTRAINT "ClassSubject_classroomId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "ClassSubject" DROP CONSTRAINT "ClassSubject_school_fkey";

-- DropForeignKey
ALTER TABLE "ClassSubject" DROP CONSTRAINT "ClassSubject_subjectId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "ClassSubject" DROP CONSTRAINT "ClassSubject_teacherId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Classroom" DROP CONSTRAINT "Classroom_headTeacherId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Classroom" DROP CONSTRAINT "Classroom_levelId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Classroom" DROP CONSTRAINT "Classroom_roomId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Classroom" DROP CONSTRAINT "Classroom_school_fkey";

-- DropForeignKey
ALTER TABLE "Classroom" DROP CONSTRAINT "Classroom_yearId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Discount" DROP CONSTRAINT "Discount_enrollmentId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Discount" DROP CONSTRAINT "Discount_school_fkey";

-- DropForeignKey
ALTER TABLE "Enrollment" DROP CONSTRAINT "Enrollment_classroomId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Enrollment" DROP CONSTRAINT "Enrollment_school_fkey";

-- DropForeignKey
ALTER TABLE "Enrollment" DROP CONSTRAINT "Enrollment_studentId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Enrollment" DROP CONSTRAINT "Enrollment_yearId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Evaluation" DROP CONSTRAINT "Evaluation_classSubjectId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Evaluation" DROP CONSTRAINT "Evaluation_school_fkey";

-- DropForeignKey
ALTER TABLE "Evaluation" DROP CONSTRAINT "Evaluation_termId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Event" DROP CONSTRAINT "Event_school_fkey";

-- DropForeignKey
ALTER TABLE "Exam" DROP CONSTRAINT "Exam_classroomId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Exam" DROP CONSTRAINT "Exam_evaluationId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Exam" DROP CONSTRAINT "Exam_roomId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Exam" DROP CONSTRAINT "Exam_school_fkey";

-- DropForeignKey
ALTER TABLE "Exam" DROP CONSTRAINT "Exam_subjectId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Exam" DROP CONSTRAINT "Exam_teacherId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Exam" DROP CONSTRAINT "Exam_termId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Exam" DROP CONSTRAINT "Exam_yearId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "ExamDocument" DROP CONSTRAINT "ExamDocument_examId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "ExamDocument" DROP CONSTRAINT "ExamDocument_school_fkey";

-- DropForeignKey
ALTER TABLE "Expense" DROP CONSTRAINT "Expense_school_fkey";

-- DropForeignKey
ALTER TABLE "FeeItem" DROP CONSTRAINT "FeeItem_school_fkey";

-- DropForeignKey
ALTER TABLE "FeeItem" DROP CONSTRAINT "FeeItem_yearId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Grade" DROP CONSTRAINT "Grade_enrollmentId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Grade" DROP CONSTRAINT "Grade_evaluationId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Grade" DROP CONSTRAINT "Grade_school_fkey";

-- DropForeignKey
ALTER TABLE "GradeChange" DROP CONSTRAINT "GradeChange_enrollmentId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "GradeChange" DROP CONSTRAINT "GradeChange_school_fkey";

-- DropForeignKey
ALTER TABLE "GradeLock" DROP CONSTRAINT "GradeLock_classroomId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "GradeLock" DROP CONSTRAINT "GradeLock_school_fkey";

-- DropForeignKey
ALTER TABLE "GradeLock" DROP CONSTRAINT "GradeLock_termId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Guardian" DROP CONSTRAINT "Guardian_school_fkey";

-- DropForeignKey
ALTER TABLE "ImportJob" DROP CONSTRAINT "ImportJob_school_fkey";

-- DropForeignKey
ALTER TABLE "Installment" DROP CONSTRAINT "Installment_enrollmentId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Installment" DROP CONSTRAINT "Installment_school_fkey";

-- DropForeignKey
ALTER TABLE "Invoice" DROP CONSTRAINT "Invoice_enrollmentId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Invoice" DROP CONSTRAINT "Invoice_school_fkey";

-- DropForeignKey
ALTER TABLE "Lesson" DROP CONSTRAINT "Lesson_classSubjectId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Lesson" DROP CONSTRAINT "Lesson_classroomId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Lesson" DROP CONSTRAINT "Lesson_roomId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Lesson" DROP CONSTRAINT "Lesson_school_fkey";

-- DropForeignKey
ALTER TABLE "Lesson" DROP CONSTRAINT "Lesson_slotId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Lesson" DROP CONSTRAINT "Lesson_teacherId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Lesson" DROP CONSTRAINT "Lesson_yearId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Level" DROP CONSTRAINT "Level_school_fkey";

-- DropForeignKey
ALTER TABLE "Loan" DROP CONSTRAINT "Loan_bookId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Loan" DROP CONSTRAINT "Loan_school_fkey";

-- DropForeignKey
ALTER TABLE "Loan" DROP CONSTRAINT "Loan_studentId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Notification" DROP CONSTRAINT "Notification_school_fkey";

-- DropForeignKey
ALTER TABLE "Notification" DROP CONSTRAINT "Notification_userId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Payment" DROP CONSTRAINT "Payment_enrollmentId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Payment" DROP CONSTRAINT "Payment_school_fkey";

-- DropForeignKey
ALTER TABLE "Room" DROP CONSTRAINT "Room_school_fkey";

-- DropForeignKey
ALTER TABLE "Sequence" DROP CONSTRAINT "Sequence_school_fkey";

-- DropForeignKey
ALTER TABLE "ServiceEnrollment" DROP CONSTRAINT "ServiceEnrollment_school_fkey";

-- DropForeignKey
ALTER TABLE "ServiceEnrollment" DROP CONSTRAINT "ServiceEnrollment_studentId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Setting" DROP CONSTRAINT "Setting_school_fkey";

-- DropForeignKey
ALTER TABLE "SmsOutbox" DROP CONSTRAINT "SmsOutbox_absenceId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "SmsOutbox" DROP CONSTRAINT "SmsOutbox_guardianId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "SmsOutbox" DROP CONSTRAINT "SmsOutbox_school_fkey";

-- DropForeignKey
ALTER TABLE "Staff" DROP CONSTRAINT "Staff_school_fkey";

-- DropForeignKey
ALTER TABLE "Student" DROP CONSTRAINT "Student_school_fkey";

-- DropForeignKey
ALTER TABLE "StudentGuardian" DROP CONSTRAINT "StudentGuardian_guardianId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "StudentGuardian" DROP CONSTRAINT "StudentGuardian_school_fkey";

-- DropForeignKey
ALTER TABLE "StudentGuardian" DROP CONSTRAINT "StudentGuardian_studentId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Subject" DROP CONSTRAINT "Subject_school_fkey";

-- DropForeignKey
ALTER TABLE "SubjectAppreciation" DROP CONSTRAINT "SubjectAppreciation_classSubjectId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "SubjectAppreciation" DROP CONSTRAINT "SubjectAppreciation_enrollmentId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "SubjectAppreciation" DROP CONSTRAINT "SubjectAppreciation_school_fkey";

-- DropForeignKey
ALTER TABLE "SubjectAppreciation" DROP CONSTRAINT "SubjectAppreciation_termId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "Teacher" DROP CONSTRAINT "Teacher_school_fkey";

-- DropForeignKey
ALTER TABLE "Term" DROP CONSTRAINT "Term_school_fkey";

-- DropForeignKey
ALTER TABLE "Term" DROP CONSTRAINT "Term_yearId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "TermReport" DROP CONSTRAINT "TermReport_enrollmentId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "TermReport" DROP CONSTRAINT "TermReport_school_fkey";

-- DropForeignKey
ALTER TABLE "TermReport" DROP CONSTRAINT "TermReport_termId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "TimeSlot" DROP CONSTRAINT "TimeSlot_school_fkey";

-- DropForeignKey
ALTER TABLE "User" DROP CONSTRAINT "User_guardianId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "User" DROP CONSTRAINT "User_school_fkey";

-- DropForeignKey
ALTER TABLE "User" DROP CONSTRAINT "User_studentId_tenant_fkey";

-- DropForeignKey
ALTER TABLE "User" DROP CONSTRAINT "User_teacherId_tenant_fkey";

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
