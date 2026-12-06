export type TeacherServiceId =
  | 'lesson_prep'
  | 'exam_builder'
  | 'study_plan'
  | 'timetable'
  | 'records_sheets'
  | 'certificate_design';

export type TeacherServiceStatus = 'active' | 'coming_soon';

export interface TeacherServiceItem {
  id: TeacherServiceId;
  title: string;
  description: string;
  status: TeacherServiceStatus;
  highlights: string[];
}

export const TEACHER_SERVICES_CATALOG: TeacherServiceItem[] = [
  {
    id: 'exam_builder',
    title: 'إعداد اختبار',
    description:
      'بناء الاختبارات المدرسية يدوياً أو آلياً وفق الترويسة الرسمية المعتمدة مع معاينة فورية وتصدير جاهز.',
    status: 'active',
    highlights: ['توليد آلي ويدوي', 'معاينة A4 مطابقة للطباعة', 'PDF و Word و JPG'],
  },
  {
    id: 'lesson_prep',
    title: 'تحضير درس',
    description:
      'إعداد خطط التحضير اليومية والأسبوعية وفق الأهداف السلوكية واستراتيجيات التدريس المعتمدة.',
    status: 'coming_soon',
    highlights: ['أهداف تعليمية', 'أنشطة وتقويم', 'قالب طباعة A4'],
  },
  {
    id: 'study_plan',
    title: 'خطة دراسية',
    description:
      'توزيع مفردات المنهج على أسابيع الفصل الدراسي مع ربط الدروس بالمواعيد والملاحظات.',
    status: 'coming_soon',
    highlights: ['توزيع فصلي', 'مواءمة الأسابيع', 'جاهز للطباعة'],
  },
  {
    id: 'timetable',
    title: 'الجدول',
    description:
      'تنظيم جدول الحصص الأسبوعي للمعلم والفصول الدراسية بتنسيق واضح وسهل التعديل.',
    status: 'coming_soon',
    highlights: ['جدول الحصص', 'توزيع الأيام', 'تنسيق صفي'],
  },
  {
    id: 'records_sheets',
    title: 'سجلات وكشوفات',
    description:
      'إدارة كشوف الحضور والغياب وسجلات رصد درجات أعمال السنة والمشاركة الطلابية.',
    status: 'coming_soon',
    highlights: ['كشوف الدرجات', 'سجل الحضور', 'تصدير منظم'],
  },
  {
    id: 'certificate_design',
    title: 'تصميم شهادة',
    description:
      'تصميم شهادات شكر وتفوق وتقدير للطلاب والطالبات بإطارات رسمية جاهزة للطباعة.',
    status: 'coming_soon',
    highlights: ['شهادات تفوق', 'قوالب رسمية', 'تخصيص الأسماء'],
  },
];
