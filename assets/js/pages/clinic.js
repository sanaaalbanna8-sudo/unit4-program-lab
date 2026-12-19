(function (Lab) {
"use strict";

const { setupPage, consoleMode, RUN_AGAIN, createClinic, CLINIC_SAMPLE } = Lab;

const HINTS = {
  menu: [
    "1: تسجيل مريض جديد",
    "2: استدعاء المريض التالي للفحص",
    "3: إصدار فاتورة لمريض تم فحصه",
    "4: عرض آخر فاتورة صدرت",
    "5: عرض إحصائية الخدمات",
    "6: حفظ البيانات وإنهاء البرنامج",
  ],
  prompt(prompt, menu) {
    switch (prompt) {
      case "Choice: ":
        return "خدمة إضافية للمريض الذي يُفحص الآن: 1 أو 2 أو 3. الرقم 0 ينهي الفحص.";
      case "Patient ID: ":
        return menu === "1"
          ? "رمز جديد للمريض: حرف إنجليزي أولًا، ثم حروف أو أرقام (من 2 إلى 10 خانات). مثال: P1"
          : "رمز مريض مسجّل تم فحصه، مثل P1.";
      case "Patient Name: ": return "اسم المريض بالإنجليزية. مثال: Sami Khoury";
      case "Has insurance? (y/n): ": return "y إذا كان لدى المريض تأمين صحي، و n إذا لم يكن.";
      default: return "المطلوب: الإجابة عن السؤال في السطر الأخير ثم Enter.";
    }
  },
};

setupPage({
  program: "clinic",
  titleEn: "Medical Clinic Management and Patient Billing System",
  about: {
    purpose: "يسجّل هذا البرنامج مرضى عيادة طبية، ويستدعيهم للفحص حسب ترتيب وصولهم، ويسجّل الخدمات التي يحصل عليها كل مريض. يُصدر البرنامج فاتورة لكل مريض، مع خصم لمن لديه تأمين صحي، ويمكن عرض آخر فاتورة صدرت. ويعرض إحصائية بعدد مرات تقديم كل خدمة للمؤمَّنين ولغير المؤمَّنين. تبقى بيانات المرضى محفوظة بين مرة تشغيل وأخرى.",
    can: [
      "تسجيل مريض جديد: رمز، واسم، وهل لديه تأمين.",
      "استدعاء المريض التالي للفحص، وإضافة خدمات إضافية له.",
      "إصدار فاتورة لمريض تم فحصه.",
      "عرض آخر فاتورة صدرت.",
      "عرض إحصائية الخدمات.",
      "حفظ البيانات وإنهاء البرنامج.",
    ],
  },
  modes: [{
    id: "console",
    fileKey: "lab.clinic.file",
    sample: CLINIC_SAMPLE,
    mount: (host, ctx) => consoleMode(host, { createEngine: createClinic, hints: HINTS, ...ctx }),
    scenarios: [
      {
        label: "تجربة 1: ثلاثة مرضى، فحص، فواتير",
        steps: ["1", "P1", "Sami Khoury", "y", "1", "P2", "Dana Haddad", "n", "1", "P3", "Rami Saleh", "n",
          "2", "1", "2", "0", "2", "3", "0", "2", "0",
          "3", "P1", "3", "P2", "4"],
      },
      {
        label: "تجربة 2: إحصائية الخدمات بعد عدة مرضى",
        steps: ["1", "S1", "Lina Odeh", "y", "1", "S2", "Omar Said", "n", "1", "S3", "Huda Amin", "y",
          "1", "S4", "Karim Zaid", "n",
          "2", "1", "0", "2", "2", "3", "0", "2", "3", "3", "0", "2", "1", "2", "0", "5"],
      },
      {
        label: "تجربة 3: حفظ، ثم إعادة التشغيل: من بقي في الدور؟",
        steps: ["1", "A1", "Amal Saleh", "y", "1", "A2", "Basel Odeh", "n", "1", "A3", "Ziad Nasser", "n",
          "2", "1", "0", "3", "A1", "6", RUN_AGAIN, "2", "0", "4", "5"],
      },
      {
        label: "تجربة 4: إدخالات خاطئة عمدًا",
        steps: ["", "2", "3", "P9", "1", "P", "1", "Q1", "Mona Ali", "maybe", "2", "5", "x", "0", "3", "Q1"],
      },
    ],
  }],
});
})(globalThis.Lab = globalThis.Lab || {});
