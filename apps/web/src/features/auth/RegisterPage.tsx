import { zodResolver } from "@hookform/resolvers/zod";
import { registerSchema, TERMS_VERSION } from "@lesson/shared";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router";
import type { input as ZodInput } from "zod";
import { useRegister } from "../../hooks/useAuth";
import { ApiError } from "../../lib/api";
import { authErrorMessage } from "./errorMessage";

type Values = ZodInput<typeof registerSchema>;

export function RegisterPage() {
  const navigate = useNavigate();
  const signUp = useRegister();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: "", password: "", termsVersion: TERMS_VERSION },
  });
  const onSubmit = handleSubmit((values) =>
    signUp.mutate(
      { ...values, termsAccepted: true, termsVersion: TERMS_VERSION },
      { onSuccess: () => void navigate("/lessons") },
    ),
  );

  return (
    <main>
      <h2>新規登録</h2>
      <form noValidate onSubmit={(e) => void onSubmit(e)}>
        <p>
          <label htmlFor="register-email">メールアドレス</label>
          <input
            id="register-email"
            type="email"
            autoComplete="username"
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={errors.email ? "register-email-error" : undefined}
            {...register("email")}
          />
          {errors.email && (
            <span id="register-email-error" role="alert">
              メールアドレスの形式を確認してください
            </span>
          )}
        </p>
        <p>
          <label htmlFor="register-password">パスワード(12文字以上)</label>
          <input
            id="register-password"
            type="password"
            autoComplete="new-password"
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={
              errors.password ? "register-password-error" : undefined
            }
            {...register("password")}
          />
          {errors.password && (
            <span id="register-password-error" role="alert">
              {errors.password.message}
            </span>
          )}
        </p>
        <ul>
          <li>生徒の個人情報は入力しないでください。</li>
          <li>
            入力した内容は、AIの処理のため、外部のAIサービスへ送られます。
          </li>
          <li>入力した本文は、サーバーに保存されません。</li>
        </ul>
        <p>
          <input
            id="register-terms"
            type="checkbox"
            aria-invalid={errors.termsAccepted ? true : undefined}
            aria-describedby={
              errors.termsAccepted ? "register-terms-error" : undefined
            }
            {...register("termsAccepted")}
          />
          <label htmlFor="register-terms">利用条件に同意する</label>
          {errors.termsAccepted && (
            <span id="register-terms-error" role="alert">
              登録には同意が必要です
            </span>
          )}
        </p>
        {signUp.error && (
          <p role="alert">
            {authErrorMessage(
              signUp.error instanceof ApiError ? signUp.error.code : undefined,
            )}
          </p>
        )}
        <button type="submit" disabled={signUp.isPending}>
          登録する
        </button>
      </form>
      <p>
        <Link to="/login">ログインへ</Link> / <Link to="/terms">利用条件</Link>{" "}
        / <Link to="/about">このアプリについて</Link>
      </p>
    </main>
  );
}
