import { randomBytes } from "node:crypto";

/** シードの設定の誤り。メッセージは、秘密を含まないので、そのまま表示してよい。 */
export class SeedSetupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SeedSetupError";
  }
}

export const DEMO_EMAIL = "demo@example.com";
export const DEMO_LESSON_TTL_DAYS = 30;

// 自作の架空の問題文。教科書や問題集の本文は使わない。
export const DEMO_LESSON_BODY = {
  sourceText: [
    "【2次関数の最大・最小】ねらい: 頂点と定義域の端を見比べて、最大・最小を判断する",
    "",
    "問1 関数 y = x² − 6x + 4 の最小値と、そのときの x の値を求めなさい。",
    "",
    "問2 関数 y = −2x² + 8x − 3(0 ≦ x ≦ 3)の最大値と最小値を、それぞれ求めなさい。",
    "",
    "問3 長さ24 m の柵を使って、壁に沿った長方形の花壇を作る。壁の側には柵を使わないとき、花壇の面積が最大になる縦と横の長さを求めなさい。",
  ].join("\n"),
  unitName: "数学Ⅰ 2次関数",
  schoolLevel: "MID",
  durationMin: 50,
  device: "ONE_PER_STUDENT_SCHOOL",
  studentContext:
    "架空のクラス。平方完成の計算は安定しているが、文章題で式を立てる場面で手が止まる生徒が多い。",
  advancedTask:
    "問3の花壇を、壁の角に作る場合(壁に接する辺が2つ)に変えて、面積が最大になる形を考える。",
  minimumLine:
    "問1(平方完成で頂点を求める)まで確実に解ければ、今日の最低ラインとする。",
} as const;

export type DemoActivity = {
  position: number;
  content: string;
  plannedMin: number;
};

export const DEMO_ACTIVITIES: readonly DemoActivity[] = [
  {
    position: 1,
    plannedMin: 5,
    content:
      "問1を、まず個人で解く(個人思考)。平方完成をして、頂点の座標を求める。",
  },
  {
    position: 2,
    plannedMin: 8,
    content:
      "ペアで、問1の解き方を順に説明し合う(ペア)。聞く側は、「なぜその形に変形したのか」を1つ質問する。",
  },
  {
    position: 3,
    plannedMin: 10,
    content: "問2を、個人で解く(個人思考)。定義域の端での値も、計算してみる。",
  },
  {
    position: 4,
    plannedMin: 12,
    content:
      "問2の最大値・最小値の求め方を、全体で練り上げる(練り上げ)。頂点と定義域の端のどちらで最大・最小になるかを、グラフを描いて説明し合う。",
  },
  {
    position: 5,
    plannedMin: 10,
    content:
      "問3を、個人で式に表す(個人思考)。続けて、ペアで式を見比べ、x の範囲(0 < x < 12)を確かめる(ペア)。",
  },
  {
    position: 6,
    plannedMin: 5,
    content:
      "今日わかったことを、3行で書く(個人思考)。頂点と定義域の端を、どう見比べたかを入れる。",
  },
];

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * シードを実行してよい接続先かを確かめる。
 * 本番のDBに、既知のメールのアカウントを作らないための安全装置。
 * 見るのは、ホスト名と、host / hostaddr の上書き指定だけ。ローカルに見える接続
 * (SSHトンネルなど)で、本番につながっている場合は、検出できない。
 * 問題がなければ、接続先のURLを返す。
 */
export function assertSafeSeedTarget(
  databaseUrl: string | undefined,
  nodeEnv: string | undefined,
): string {
  if (nodeEnv === "production") {
    throw new SeedSetupError(
      "NODE_ENV=production では、シードを実行しません。",
    );
  }
  if (databaseUrl === undefined || databaseUrl === "") {
    throw new SeedSetupError("DATABASE_URL がありません。");
  }
  let url: URL;
  try {
    url = new URL(databaseUrl);
  } catch {
    throw new SeedSetupError("DATABASE_URL を、URL として読めません。");
  }
  const hasHostOverride =
    url.searchParams.has("host") || url.searchParams.has("hostaddr");
  if (hasHostOverride) {
    throw new SeedSetupError(
      "DATABASE_URL に、接続先を上書きする指定(host / hostaddr)があります。",
    );
  }
  const isLocalHost = LOCAL_HOSTS.has(url.hostname);
  if (!isLocalHost) {
    throw new SeedSetupError(
      `接続先(${url.hostname})が、ローカルではありません。シードは、自分のPCのDBにだけ実行できます。`,
    );
  }
  return databaseUrl;
}

// packages/shared の passwordSchema と同じ範囲
const PASSWORD_MIN_LENGTH = 12;
const PASSWORD_MAX_LENGTH = 128;

export function resolveDemoPassword(fromEnv: string | undefined): {
  password: string;
  generated: boolean;
} {
  if (fromEnv === undefined || fromEnv === "") {
    return { password: randomBytes(24).toString("base64url"), generated: true };
  }
  if (
    fromEnv.length < PASSWORD_MIN_LENGTH ||
    fromEnv.length > PASSWORD_MAX_LENGTH
  ) {
    throw new SeedSetupError(
      `SEED_DEMO_PASSWORD は、${PASSWORD_MIN_LENGTH}〜${PASSWORD_MAX_LENGTH}文字にしてください。`,
    );
  }
  return { password: fromEnv, generated: false };
}
