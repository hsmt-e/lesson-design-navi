# lesson-design-navi

## 概要

## 作った理由

## 起動方法

## 構成図

## 設計判断

## テスト

## 意図的に外したもの

### 本物のDBのテスト(2-9)

- テスト用のDB `lesson_test` を、開発用のDBとは別に作る(名前が `_test` で終わらないと、テストは止まる)。
- `.env` に `TEST_DATABASE_URL` を書く(キー名は `.env.example` にある)。
- テスト用DBにマイグレーションを適用する: `DATABASE_URL=<テスト用の接続先> pnpm --filter api exec prisma migrate deploy`
- `pnpm test` で、本物のDBのテストも動く。`TEST_DATABASE_URL` が無いときは、失敗する(静かに飛ばさない)。
