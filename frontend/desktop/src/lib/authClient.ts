/// <reference types="vite/client" />
/// <reference types="vite/client" />
import { createAuthClient } from "better-auth/react";

const TOKEN_STORAGE_KEY = "ganegan-desktop-auth-token";

export const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:4000";

export function getAuthToken(): string | null {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setAuthToken(token: string | null): void {
    if(token) {
        localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
}

export const authClient = createAuthClient({
    baseURL: API_BASE_URL,
    fetchOptions: {
        auth: {
            type: "Bearer",
            token: () => getAuthToken() ?? undefined,
        },
        onSuccess(ctx) {
            const token = ctx.response.headers.get('set-auth-token');
            if(token) setAuthToken(token);
        }
    }
});