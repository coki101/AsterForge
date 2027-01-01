const skip = new Set(
  "for and the una con que los las del por from build develop create design make need want help tool simple using with where from that this users user their when should lets allows people have will would into para quiero crear desarrolla desarrollar crear permita hacer donde pueda aplicación plataforma app application platform website project idea sobre".split(
    " ",
  ),
);
export function keywords(idea: string) {
  return [
    ...new Set(
      idea
        .toLowerCase()
        .replace(/https?:\S+|\S+@\S+|[\w-]{25,}/gi, " ")
        .match(/[\p{L}][\p{L}\d]{2,20}/gu),
    ),
  ]
    .filter((x) => !skip.has(x))
    .slice(0, 3)
    .join(" ");
}
export function blueprint(idea: string) {
  const options: [RegExp, string, string, string, string][] = [
    [
      /crypto|cripto|bitcoin|btc|alert|monitor|price|precio|liquidity|trading|token|signal|solana/i,
      "Watchlist",
      "Asset or condition",
      "Add alert",
      "Triggered",
    ],
    [
      /bookings?|reserv|cita|appointment|calendar/i,
      "Bookings",
      "Customer and time",
      "Book slot",
      "Confirmed",
    ],
    [
      /shop|marketplace|store|invent|tienda|sell|producto/i,
      "Catalog",
      "Product and price",
      "Add item",
      "Sold",
    ],
    [
      /budget|expense|gasto|presupuesto/i,
      "Expenses",
      "Expense and amount",
      "Record",
      "Paid",
    ],
    [
      /learn|course|study|education|curso|estudi/i,
      "Learning plan",
      "Lesson",
      "Add lesson",
      "Completed",
    ],
    [
      /fitness|gym|workout|entren/i,
      "Training plan",
      "Exercise",
      "Add exercise",
      "Completed",
    ],
    [
      /recipe|meal|receta|food/i,
      "Meal planner",
      "Dish",
      "Add dish",
      "Prepared",
    ],
    [/game|juego|sport/i, "Scoreboard", "Player", "Add player", "Winner"],
    [/./, "Project board", "Task", "Add task", "Done"],
  ];
  const [, title, field, action, done] =
    options.find(([pattern]) => pattern.test(idea)) ||
    options[options.length - 1];
  return { title, field, action, done };
}
export type Reference = {
  id: string;
  url: string;
  evidence: {
    title: string;
    excerpt: string;
    relevance: number;
    repo?: {
      manifests?: string[];
      dependencies?: Record<string, string>;
      release?: string;
      archived?: boolean;
      stars?: number;
      license?: string;
      language?: string;
    };
  };
};
export function shortlist(rows: Reference[]) {
  return rows
    .filter(
      (r) =>
        r.evidence?.repo &&
        !r.evidence.repo.archived &&
        /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/?$/.test(r.url),
    )
    .sort(
      (a, b) =>
        b.evidence.relevance - a.evidence.relevance ||
        (b.evidence.repo?.stars || 0) - (a.evidence.repo?.stars || 0),
    )
    .slice(0, 3);
}
