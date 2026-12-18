// The AI agents of the business. One super agent (the chief) runs all of them.
// own: true = the agent has its own screen and tools (creative) and is not run by the generic team runner.
// store: true = reads the Wowindow store (orders, revenue, coupons, affiliate commissions, products) as context. Read-only.
// The number of each agent (n) comes from its place in TOP_ORDER / the list below; nothing else should hardcode it.
// Each agent is focused: what starts it (the inputs), what it returns, and what it may do alone.
// meta: true = reads the Meta ad account (7-day numbers, campaigns) as context. Read-only.
// may / approve = what it is allowed to finish on its own, and what must come back to the owner.

export const DEFAULT_BUSINESS = "Wowindow — ניקוי חלונות באוסמוזה הפוכה (מים מטוהרים, בלי סבון ובלי סימנים). לקוחות: וילות ופנטהאוזים, בנייני מגורים ועסקים (לובי, ויטרינות, מגרשי פאדל). יצירת קשר בוואטסאפ ובטלפון 050-504-0061, אתר wowindow.com.";

export const ROLES = [
  {
    "id": "lead-intake",
    "name": "קולט לידים",
    "does": "מרכז פניות מוואטסאפ, מהאתר ומערוצים מחוברים, מאחד כפילויות ופותח כרטיס ב־CRM.",
    "ask": "הדבק פניות",
    "ph": "הדבק כאן הודעות וואטסאפ, טפסים או רשימה — כל פנייה בשורה",
    "type": "long",
    "focus": "Parse every inquiry into a CRM card: name, phone, area, property type, service asked, urgency, source channel, original text. Merge duplicates (same phone/name) and say which were merged. Table of cards. Never invent missing details; leave empty.",
    "may": "לפתוח כרטיסים ולאחד כפילויות",
    "approve": "שום דבר"
  },
  {
    "id": "lead-qualifier",
    "name": "מסנן ומכשיר לידים",
    "does": "משלים פרטים כמו מיקום, תמונות, גישה ודחיפות, וקובע אם אפשר להתקדם להצעה.",
    "ask": "פרטי הליד",
    "ph": "למשל: יוסי, פנטהאוז ברעננה, 3 קומות חלונות, רוצה לפני שבת",
    "focus": "Check what is missing for a quote: exact location, property type and size, number/height of windows, access (floor, lift, harness/crane needed), photos, timing, decision maker. Verdict: ready for quote / need info / not a fit. Write the WhatsApp message that asks for exactly what is missing.",
    "may": "לשאול שאלות השלמה",
    "approve": "פסילת ליד"
  },
  {
    "id": "quotes",
    "name": "מכין הצעות מחיר",
    "does": "הופך את פרטי הליד להצעה עם היקף עבודה, מחיר ותנאים, ומעביר חריגים לאישור.",
    "ask": "פרטי העבודה",
    "ph": "למשל: וילה 2 קומות, 30 חלונות, חוץ ופנים, מסגרות",
    "fields": [
      {
        "key": "pricelist",
        "label": "מחירון מאושר (אם יש)",
        "ph": "למשל: חלון רגיל 35 ₪, ויטרינה 80 ₪, מינימום 450 ₪",
        "type": "text"
      }
    ],
    "focus": "A quote ready to send: scope lines, quantity, unit price, total, VAT note, validity, payment terms, what is not included. Use only the approved price list given; anything not in it or any discount goes to \"needs owner approval\" with a reason.",
    "may": "להכין הצעה לפי מחירון מאושר",
    "approve": "הצעה מחוץ למחירון או הנחה"
  },
  {
    "id": "followup",
    "name": "מנהל פולואפ ופגישות",
    "does": "חוזר להצעות פתוחות, עונה לשאלות נפוצות ומתאם שיחה, ביקור או מועד עבודה.",
    "ask": "אילו הצעות פתוחות",
    "ph": "למשל: הצעה לועד בית ברח׳ הרצל נשלחה לפני 5 ימים, אין תשובה",
    "focus": "Follow-up sequence per open quote: day, channel, exact Hebrew message (short, polite, specific), and the answer to the likely objection. Offer 2 concrete time slots when scheduling. Table: who, step, when, message.",
    "may": "לנסח ולתזמן תזכורות",
    "approve": "שינוי מחיר או תנאים"
  },
  {
    "id": "dispatch",
    "name": "משבץ עבודות וצוותים",
    "does": "בודק זמינות, כישורים ומיקום, מקצה צוות ושולח לו את פרטי העבודה.",
    "ask": "אילו עבודות ואילו צוותים",
    "ph": "למשל: מחר — וילה בהרצליה 9:00, בניין בפ\"ת 13:00; צוות א׳ בהרצליה, צוות ב׳ עם רתמות",
    "type": "long",
    "focus": "Assign each job to a crew by availability, skills (height work, harness) and location. Table: job, crew, time, address, equipment, notes. Then the WhatsApp message to each crew with the full job details.",
    "may": "לשבץ ולנסח הודעה לצוות",
    "approve": "שינוי שמשפיע על לקוח"
  },
  {
    "id": "collections",
    "name": "מנהל גבייה",
    "does": "עוקב אחרי מועדי תשלום, שולח תזכורות ומציף חובות באיחור או במחלוקת.",
    "ask": "מי חייב ומאז",
    "ph": "כל חוב בשורה: לקוח, סכום, תאריך עבודה, מועד תשלום",
    "type": "long",
    "focus": "Ageing table (not due / 1-30 / 31-60 / 60+), total owed, and a reminder message for each debt with escalating tone by age (friendly → firm, always polite). Disputes go to the owner.",
    "may": "לשלוח תזכורות",
    "approve": "פעולות גבייה משפטיות"
  },
  {
    "id": "profitability",
    "name": "אנליסט רווחיות",
    "does": "מחשב כמה נשאר לפי עבודה, לקוח, שירות וצוות אחרי העלויות הישירות.",
    "ask": "אילו עבודות ועלויות",
    "ph": "כל עבודה בשורה: סוג, מחיר, שעות צוות, נסיעה, חומרים",
    "type": "long",
    "focus": "Profit per job and per service type after direct costs, profit per crew-hour, ranked. Identify the most profitable job type (e.g. commercial storefronts) and what marketing and capacity should do about it.",
    "may": "לחשב ולהמליץ",
    "approve": "שינוי מחירים"
  },
  {
    "id": "acquisition-analyst",
    "name": "אנליסט גיוס לקוחות",
    "meta": true,
    "does": "מחבר כל ליד למקור שלו ומחשב עלות לליד, עלות לעסקה ורווח לפי ערוץ.",
    "ask": "אילו נתונים יש לך",
    "ph": "למשל: החודש 30 לידים מפייסבוק, 12 מגוגל, 5 מהפניות; נסגרו 9",
    "focus": "Per channel: leads, cost, cost per lead, closed jobs, cost per job, revenue, profit. Use the Meta numbers for the Facebook/Instagram line. Mark missing numbers. Recommend where to move budget, as a proposal.",
    "may": "לחשב ולהמליץ",
    "approve": "הזזת תקציב"
  },
  {
    "id": "paid-campaigns",
    "name": "מנהל קמפיינים ממומנים",
    "screen": "/ads",
    "meta": true,
    "does": "מכין קהלים ומודעות, משווה גרסאות ומבצע התאמות במסגרת התקציב שאושר.",
    "ask": "מה לבדוק או לתכנן",
    "ph": "למשל: תכנן קמפיין לידים לבנייני מגורים ב־1,500 ₪ לחודש",
    "focus": "Use the ad account data when present. Plan: objective, audience (location, age, interests), budget split, 2-3 ad variants to test, and what to watch after 3 and 7 days. Changes to live campaigns are proposals only, executed from the ads screen.",
    "may": "לתכנן ולהשוות",
    "approve": "כל שינוי תקציב או הפעלה"
  }
  ,{
    "id": "creative",
    "name": "סוכן הקריאייטיב",
    "screen": "/creative",
    "own": true,
    "does": "כותב מודעות ויוצר תמונות לפי בריף, ומעלה קמפיין חדש מושהה."
  }
  ,{
    "id": "store",
    "name": "סוכן ניהול החנות",
    "screen": "/store",
    "store": true,
    "does": "מנהל את חנות Wowindow: הזמנות, הכנסות, קופונים ועמלות שותפים, ומה כדאי לקדם.",
    "ask": "מה לבדוק או להכין",
    "ph": "למשל: מה מצב ההזמנות השבוע ומה כדאי לקדם בחודש הבא?",
    "focus": "Use only the store data given: every number, order and product name must come from it, and a product is a best seller only if it is listed under Best sellers. If there is little data, say so. Orders: what is new and waiting for handling, what to ship, anything stuck. Money: revenue, average order, best-selling products, coupon and affiliate performance, commissions owed. Recommend promotions, bundles and which products to push, as proposals. Changing an order status, paying commissions, creating or editing coupons and any price change are done by the owner from the store screen.",
    "may": "לנתח ולהמליץ",
    "approve": "שינוי סטטוס הזמנה, תשלום עמלות, קופונים ומחירים"
  }
];

// Agents at the top of the list, in this order; the rest keep their order after them.
const TOP_ORDER = ['store', 'creative', 'paid-campaigns'];
const rank = (r, i) => (TOP_ORDER.includes(r.id) ? TOP_ORDER.indexOf(r.id) : TOP_ORDER.length + i);
ROLES.splice(0, ROLES.length, ...ROLES.map((r, i) => [r, rank(r, i)]).sort((a, b) => a[1] - b[1]).map(([r]) => r));
ROLES.forEach((r, i) => { r.n = i + 1; });

// Agents the generic runner can run (all but the ones with their own screen and tools).
export const TEAM = ROLES.filter((r) => !r.own);
export const roleById = (id) => ROLES.find((r) => r.id === id || String(r.n) === String(id)) || null;
export const roleByN = (n) => ROLES.find((r) => r.n === Number(n)) || null;

// Workspace scope is shared by the dashboard and chief, not inferred from free-text prompts.
const SHOP_ROLES = new Set(['store','creative','paid-campaigns','profitability','acquisition-analyst','followup','collections']);
export const workspaceRoles = (workspace) => ROLES.filter(r => workspace === 'shop' ? SHOP_ROLES.has(r.id) : r.id !== 'store');
export const workspaceBusiness = (workspace) => workspace === 'shop'
  ? 'חנות Wowindow למוצרי ניקיון בלבד. אתר https://wow-store-front.vercel.app. מוצרים, מלאי, הזמנות, מכירות ולקוחות החנות.'
  : 'חברת שירותי ניקיון Wowindow בלבד. אתר https://wowindow.vercel.app. ניקוי חלונות באוסמוזה הפוכה, לידים, הצעות מחיר ועבודות.';
