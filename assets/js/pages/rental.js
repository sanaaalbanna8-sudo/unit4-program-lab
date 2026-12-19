(function (Lab) {
"use strict";

const { setupPage, consoleMode, desktopMode, createRentalConsole, RENTAL_SAMPLE } = Lab;

const HINTS = {
  menu: [
    "1: إضافة نوع سيارة إلى الأسطول",
    "2: استئجار سيارة لزبون",
    "3: إرجاع سيارة",
    "4: عرض تقرير الأسطول",
    "5: عرض آخر سيارة أُرجعت",
    "6: حفظ البيانات وإنهاء البرنامج",
  ],
  prompt(prompt, menu) {
    switch (prompt) {
      case "Car ID: ":
        if (menu === "1") return "رمز جديد لنوع السيارة: حرف إنجليزي أولًا، ثم حروف أو أرقام (من 2 إلى 10 خانات). مثال: EC1";
        if (menu === "3") return "رمز نوع السيارة التي تُرجَع، مثل EC1.";
        return "رمز نوع سيارة موجود، مثل EC1. الخيار 4 يعرض الرموز الموجودة.";
      case "Car Model: ": return "اسم الطراز بالإنجليزية. مثال: Economy Hatchback";
      case "Number of cars: ": return "عدد السيارات من هذا النوع في الأسطول. مثال: 3";
      case "Daily rate: ": return "سعر الاستئجار لليوم الواحد. مثال: 25.50";
      case "Customer name: ": return "اسم الزبون بالإنجليزية. مثال: Sami";
      case "Number of days (1-30): ": return "عدد أيام الاستئجار. مثال: 5";
      default: return "المطلوب: الإجابة عن السؤال في السطر الأخير ثم Enter.";
    }
  },
};

setupPage({
  program: "rental",
  titleEn: "Car Rental Fleet Management System",
  about: {
    purpose: "يدير هذا البرنامج أسطول سيارات لشركة تأجير: أنواع السيارات، وعدد السيارات من كل نوع، والسعر اليومي. يحسب البرنامج كلفة الاستئجار حسب عدد الأيام، ويسجّل إرجاع السيارات، ويخدم الزبائن الذين ينتظرون سيارة عندما تتوفر. ويعرض تقريرًا عن استخدام الأسطول، ويحفظ البيانات بين مرة تشغيل وأخرى. للبرنامج نسختان: نسخة نصية، ونسخة ذات نوافذ، ولكلٍّ منهما ملف بيانات خاص.",
    can: [
      "إضافة نوع سيارة: رمز، واسم الطراز، وعدد السيارات، والسعر اليومي.",
      "استئجار سيارة لزبون لعدد من الأيام، ومعرفة الكلفة.",
      "إرجاع سيارة، ومتابعة ما يحدث للزبائن المنتظرين.",
      "عرض تقرير الأسطول ونسبة استخدام كل نوع.",
      "عرض آخر سيارة أُرجعت.",
      "حفظ البيانات وإنهاء البرنامج (في النسخة ذات النوافذ: عند إغلاق النافذة).",
    ],
  },
  modes: [
    {
      id: "console",
      label: "النسخة النصية (Console)",
      fileKey: "lab.rental.file",
      sample: RENTAL_SAMPLE,
      mount: (host, ctx) => consoleMode(host, { createEngine: createRentalConsole, hints: HINTS, ...ctx }),
      scenarios: [
        {
          label: "تجربة 1: سيارة واحدة وزبونان",
          steps: ["1", "EC1", "Economy Hatchback", "1", "30",
            "2", "EC1", "Sami", "3", "2", "EC1", "Dana", "4",
            "3", "EC1", "4", "5"],
        },
        {
          label: "تجربة 2: مقارنة الكلفة لـ 5 و7 و10 و15 يومًا",
          steps: ["1", "RC1", "Comfort Sedan", "4", "100",
            "2", "RC1", "Customer A", "5", "2", "RC1", "Customer B", "7",
            "2", "RC1", "Customer C", "10", "2", "RC1", "Customer D", "15", "4"],
        },
        {
          label: "تجربة 3: إدخالات خاطئة عمدًا",
          steps: ["7", "3", "ZZ1", "1", "EC1", "Hatch", "0", "60", "2", "zero", "-5", "25",
            "3", "EC1", "2", "EC1", "", "2", "EC1", "Sami", "45", "30"],
        },
      ],
    },
    {
      id: "desktop",
      label: "النسخة ذات النوافذ (Desktop window)",
      fileKey: "lab.rentalgui.file",
      sample: RENTAL_SAMPLE,
      mount: (host, ctx) => desktopMode(host, ctx),
      scenarios: [
        {
          label: "تجربة 1: سيارة واحدة وزبونان",
          steps: [
            { fill: { id: "EC1", model: "Economy Hatchback", count: 1, rate: "30" } }, { click: "add" },
            { fill: { customer: "Sami", days: 3 } }, { click: "rent" },
            { fill: { customer: "Dana", days: 4 } }, { click: "rent" },
            { click: "return" }, { click: "report" }, { click: "last" },
          ],
        },
        {
          label: "تجربة 2: مقارنة الكلفة لـ 5 و7 و10 و15 يومًا",
          steps: [
            { fill: { id: "RC1", model: "Comfort Sedan", count: 4, rate: "100" } }, { click: "add" },
            { fill: { customer: "Customer A", days: 5 } }, { click: "rent" },
            { fill: { customer: "Customer B", days: 7 } }, { click: "rent" },
            { fill: { customer: "Customer C", days: 10 } }, { click: "rent" },
            { fill: { customer: "Customer D", days: 15 } }, { click: "rent" },
            { click: "report" },
          ],
        },
        {
          label: "تجربة 3: رسائل الخطأ",
          steps: [
            { click: "add" }, { ok: true },
            { fill: { id: "EC1", model: "Hatch", rate: "abc" } }, { click: "add" }, { ok: true },
            { fill: { rate: "25" } }, { click: "add" },
            { click: "rent" }, { ok: true },
            { click: "return" }, { ok: true },
            { fill: { id: "ZZ9" } }, { click: "rent" }, { ok: true },
          ],
        },
      ],
    },
  ],
});
})(globalThis.Lab = globalThis.Lab || {});
