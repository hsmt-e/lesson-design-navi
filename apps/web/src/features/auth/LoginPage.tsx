import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema } from "@lesson/shared";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router";
import type { input as ZodInput } from "zod";
import { useLogin } from "../../hooks/useAuth";
import { ApiError } from "../../lib/api";
import { authErrorMessage } from "./errorMessage";

type Values = ZodInput<typeof loginSchema>;

export function LoginPage() {
  const navigate = useNavigate();
  const login = useLogin();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });
  const onSubmit = handleSubmit((values) =>
    login.mutate(values, { onSuccess: () => void navigate("/lessons") }),
  );

  return (
    <main>
      <h2>ログイン</h2>
      <form noValidate onSubmit={(e) => void onSubmit(e)}>
        <p>
          <label htmlFor="login-email">メールアドレス</label>
          <input
            id="login-email"
            type="email"
            autoComplete="username"
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={errors.email ? "login-email-error" : undefined}
            {...register("email")}
          />
          {errors.email && (
            <span id="login-email-error" role="alert">
              メールアドレスの形式を確認してください
            </span>
          )}
        </p>
        <p>
          <label htmlFor="login-password">パスワード</label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={
              errors.password ? "login-password-error" : undefined
            }
            {...register("password")}
          />
          {errors.password && (
            <span id="login-password-error" role="alert">
              パスワードを入力してください
            </span>
          )}
        </p>
        {login.error && (
          <p role="alert">
            {authErrorMessage(
              login.error instanceof ApiError ? login.error.code : undefined,
            )}
          </p>
        )}
        <button type="submit" disabled={login.isPending}>
          ログインする
        </button>
      </form>
      <p>
        <Link to="/register">新規登録</Link> / <Link to="/terms">利用条件</Link>{" "}
        / <Link to="/about">このアプリについて</Link>
      </p>
    </main>
  );
}
