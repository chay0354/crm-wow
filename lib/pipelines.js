// Flows: several roles in a row, each one gets the previous one's output.
// This is where the value comes from — the roles pass information to each other.

export const PIPELINES = [
  {
    id: 'lead-to-cash',
    name: 'מפנייה בוואטסאפ עד עבודה שנגבתה',
    blurb: 'קליטה, סינון, הצעת מחיר, פולואפ, שיבוץ צוות וגבייה — על ליד אמיתי.',
    steps: [16, 17, 18, 19, 22, 38],
    ask: 'הדבק פנייה של לקוח',
    ph: 'למשל: "היי, יש לי וילה בכפר שמריהו, 2 קומות, הרבה זכוכית. כמה עולה ניקוי ומתי אפשר?" — דני 052-…',
  },
  {
    id: 'profitable-marketing',
    name: 'שיווק שמביא עוד מהעבודות הרווחיות',
    blurb: 'מוצא את סוג העבודה שמשאיר הכי הרבה כסף, ומכוון אליו פרסום, וידאו וקיבולת.',
    steps: [49, 15, 11, 8, 21],
    ask: 'נתוני העבודות האחרונות',
    ph: 'כל עבודה בשורה: סוג, מחיר, שעות צוות, נסיעה, חומרים, ומאיפה הגיע הליד',
  },
  {
    id: 'weekly-review',
    name: 'סקירה שבועית להנהלה',
    blurb: 'מנקה את הנתונים, מפיק דוח, חוזה תזרים ומציע מה לשפר.',
    steps: [46, 48, 40, 50],
    ask: 'נתוני השבוע',
    ph: 'הדבק מה שיש: לידים, הצעות, סגירות, עבודות, גבייה, הוצאות, יתרה בבנק',
  },
];

export const pipelineById = (id) => PIPELINES.find((p) => p.id === id) || null;
