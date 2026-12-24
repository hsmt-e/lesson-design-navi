import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";

export type LoginValues = { email: string; password: string };
export type RegisterValues = LoginValues & {
  termsAccepted: true;
  termsVersion: string;
};

export function postLogin(values: LoginValues) {
  return api("/auth/login", { method: "POST", body: values });
}

export function postRegister(values: RegisterValues) {
  return api("/auth/register", { method: "POST", body: values });
}

// 前の利用者のデータが残らないように、キャッシュを空にする
export function clearCache(queryClient: QueryClient) {
  queryClient.clear();
}

export const loginMutation = (client: QueryClient) =>
  mutationOptions({
    mutationFn: postLogin,
    onSuccess: () => clearCache(client),
  });

export const registerMutation = (client: QueryClient) =>
  mutationOptions({
    mutationFn: postRegister,
    onSuccess: () => clearCache(client),
  });

export function useLogin() {
  return useMutation(loginMutation(useQueryClient()));
}

export function useRegister() {
  return useMutation(registerMutation(useQueryClient()));
}
