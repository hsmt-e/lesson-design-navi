/** 中身を作るまでの仮の画面。各画面のタスクで、置き換える */
export function PlaceholderPage({ title }: { title: string }) {
  return (
    <main>
      <h2>{title}</h2>
      <p>この画面は、準備中です。</p>
    </main>
  );
}
