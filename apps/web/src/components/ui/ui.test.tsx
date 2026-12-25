import { isValidElement } from "react";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Button } from "./Button";
import { Notice } from "./Notice";
import { SegmentedControl } from "./SegmentedControl";
import { Select } from "./Select";
import { Spinner } from "./Spinner";
import { TextArea } from "./TextArea";
import { TextField } from "./TextField";

type InputProps = {
  type?: string;
  value?: string;
  onChange?: () => void;
  children?: ReactNode;
};

function radios(node: ReactNode): InputProps[] {
  if (Array.isArray(node)) return node.flatMap(radios);
  if (!isValidElement<InputProps>(node)) return [];
  if (node.props.type === "radio") return [node.props];
  return radios(node.props.children);
}

describe("表示部品", () => {
  it.each([
    <TextField id="f" label="名前" error="必須です" />,
    <TextArea id="f" label="本文" error="必須です" />,
    <Select id="f" label="単元" error="必須です" options={[]} />,
  ])("エラーと入力欄がひも付く", (element) => {
    const out = renderToStaticMarkup(element);
    expect(out).toContain('for="f"');
    expect(out).toContain('id="f"');
    expect(out).toContain('aria-invalid="true"');
    expect(out).toContain('aria-describedby="f-error"');
    expect(out).toContain('id="f-error"');
  });

  it("説明とエラーの両方が、入力欄にひも付く", () => {
    const out = renderToStaticMarkup(
      <TextField id="f" label="名前" hint="説明" error="必須です" />,
    );
    expect(out).toContain('aria-describedby="f-hint f-error"');
  });

  it("エラーが無ければ、エラーの属性を付けない", () => {
    const out = renderToStaticMarkup(<TextField label="名前" />);
    expect(out).not.toContain("aria-invalid");
    expect(out).not.toContain('role="alert"');
  });

  it("ボタンは、指定しなければ送信しない", () => {
    expect(renderToStaticMarkup(<Button>押す</Button>)).toContain(
      'type="button"',
    );
  });

  it("切り替えると、選んだ値を知らせる", () => {
    const onChange = vi.fn();
    const items = radios(
      SegmentedControl({
        legend: "優先度",
        name: "p",
        options: [
          { value: "a", label: "A" },
          { value: "b", label: "B" },
        ],
        value: "a",
        onChange,
      }),
    );
    expect(items).toHaveLength(2);
    items[1]?.onChange?.();
    expect(onChange).toHaveBeenCalledWith("b");
  });

  it("スピナーは状態を伝え、帯は閉じられない", () => {
    expect(renderToStaticMarkup(<Spinner />)).toContain('role="status"');
    expect(renderToStaticMarkup(<Notice>注意</Notice>)).not.toContain("button");
  });

  it("業務の部品を読み込まない", () => {
    const sources = import.meta.glob<string>(["./*.tsx", "!./*.test.tsx"], {
      query: "?raw",
      import: "default",
      eager: true,
    });
    expect(Object.keys(sources)).toHaveLength(10);
    for (const [file, code] of Object.entries(sources)) {
      expect(code, file).not.toMatch(
        /(from|import)\s*["'][^"']*(lib\/|hooks\/|features\/|@lesson\/|react-query|react-router)/,
      );
    }
  });
});
