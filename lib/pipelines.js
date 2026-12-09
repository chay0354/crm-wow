// Flows: several agents in a row, each one gets the previous one's output. Steps are agent ids.

export const PIPELINES = [
  {
    id: 'lead-to-cash',
    name: 'מפנייה בוואטסאפ עד עבודה שנגבתה',
    blurb: 'קליטה, סינון, הצעת מחיר, פולואפ, שיבוץ צוות וגבייה — על ליד אמיתי.',
    steps: ['lead-intake', 'lead-qualifier', 'quotes', 'followup', 'dispatch', 'collections'],
    ask: 'הדבק פנייה של לקוח',
    ph: 'למשל: "היי, יש לי וילה בכפר שמריהו, 2 קומות, הרבה זכוכית. כמה עולה ניקוי ומתי אפשר?" — דני 052-…',
  },
  {
    id: 'profitable-marketing',
    name: 'שיווק שמביא עוד מהעבודות הרווחיות',
    blurb: 'מוצא את סוג העבודה שמשאיר הכי הרבה כסף, בודק מאיפה הלידים מגיעים, ומכוון לשם את הפרסום.',
    steps: ['profitability', 'acquisition-analyst', 'paid-campaigns'],
    ask: 'נתוני העבודות האחרונות',
    ph: 'כל עבודה בשורה: סוג, מחיר, שעות צוות, נסיעה, חומרים, ומאיפה הגיע הליד',
  },
];

export const pipelineById = (id) => PIPELINES.find((p) => p.id === id) || null;
