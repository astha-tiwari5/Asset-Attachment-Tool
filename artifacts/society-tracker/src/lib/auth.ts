import { setAuthTokenGetter } from "@workspace/api-client-react";

const TOKEN_KEY = "smt_token";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export function initAuth() {
  setAuthTokenGetter(getToken);
}
