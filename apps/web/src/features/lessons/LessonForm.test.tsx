import { createLessonSchema, updateLessonSchema } from "@lesson/shared";
import { MutationObserver, QueryClient } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_VALUES, NOTICE, toRequestBody } from "./formValues";
import { LessonForm } from "./LessonForm";
import { createLessonMutation } from "../../hooks/useLessons";

const filled = {
  ...DEFAULT_VALUES,
  sourceText: "本文のマーカー",
  studentContext: "実情のマーカー",
};

function render(device: string) {
  const element = (
    <LessonForm
      defaultValues={{ ...DEFAULT_VALUES, device }}
      onSave={() => {}}
      isSaving={false}
    />
  );
  const router = createMemoryRouter([{ path: "/", element }]);
  return renderToStaticMarkup(<RouterProvider router={router} />);
}

afterEach(() => vi.unstubAllGlobals());

describe("授業の入力フォーム", () => {
  it("注意文を、自由記述の各欄と送信ボタンの近くに出す", () => {
    expect(render("").split(NOTICE)).toHaveLength(9 + 1);
    expect(render("OTHER").split(NOTICE)).toHaveLength(10 + 1);
  });

  it("本文と生徒の実情は、送らない", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      Response.json({ lesson: { id: "1" } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const client = new QueryClient();
    // スキーマを通すと余分な項目が消えるので、ここでは通さずに渡す
    await new MutationObserver(client, createLessonMutation(client)).mutate(
      toRequestBody(filled) as never,
    );
    const sent = String(fetchMock.mock.calls[0]?.[1]?.body);
    expect(sent).toContain("schoolLevel");
    expect(sent).not.toContain("マーカー");
  });

  it("空の欄は null、端末の「その他」は OTHER のときだけ送る", () => {
    expect(toRequestBody(DEFAULT_VALUES).unitName).toBeNull();
    const note = { ...DEFAULT_VALUES, deviceNote: "共用PC" };
    expect(toRequestBody({ ...note, device: "OTHER" }).deviceNote).toBe(
      "共用PC",
    );
    expect(toRequestBody({ ...note, device: "NO_DEVICE" }).deviceNote).toBe(
      null,
    );
  });

  it("スキーマは、OTHER 以外の端末の「その他」を拒む", () => {
    const body = toRequestBody(DEFAULT_VALUES);
    expect(createLessonSchema.safeParse(body).success).toBe(true);
    const bad = { ...body, device: "NO_DEVICE", deviceNote: "x" };
    expect(createLessonSchema.safeParse(bad).success).toBe(false);
  });

  it("作成では、端末を省いた「その他」を拒む", () => {
    const body = { schoolLevel: "MID", deviceNote: "x" };
    expect(createLessonSchema.safeParse(body).success).toBe(false);
    expect(
      createLessonSchema.safeParse({ ...body, device: "OTHER" }).success,
    ).toBe(true);
  });

  it("更新では、端末を省いた「その他」を許す", () => {
    expect(updateLessonSchema.safeParse({ deviceNote: "x" }).success).toBe(
      true,
    );
  });

  it("ブラウザの保存領域に書かない", () => {
    const sources = import.meta.glob<string>(
      ["./*.{ts,tsx}", "!./*.test.tsx"],
      {
        query: "?raw",
        import: "default",
        eager: true,
      },
    );
    for (const [file, code] of Object.entries(sources)) {
      expect(code, file).not.toMatch(/localStorage|sessionStorage|indexedDB/);
    }
  });
});
