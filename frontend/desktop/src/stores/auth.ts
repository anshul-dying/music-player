import { create } from "zustand";
import { openUrl } from "@tauri-apps/plugin-opener";
import { API_BASE_URL, authClient, setAuthToken } from "../lib/authClient";
import { requestPasswordReset } from "better-auth/api";

export interface DesktopUser {
    id: string;
    name: string;
    email: string;
    image?: string | null;
    emailVerified?: boolean;
}

export interface AuthResult {
    success: boolean;
    error?: string;
}

interface AuthState {
    user: DesktopUser | null;
    isAuthenticated: boolean;
    isLoading: boolean;
    initializeSession: () => Promise<void>;
    login: (email: string, password: string) => Promise<AuthResult>;
    register: (name: string, email: string, password: string) => Promise<AuthResult>;
    requestPasswordReset: (email: string) => Promise<AuthResult>;
    resetPassword: (newPassword: string, token: string) => Promise<AuthResult>;
    loginWithGoogle: () => Promise<AuthResult>;
    handleDeepLinkCallback: (url: string) => Promise<void>;
    logout: () => Promise<void>;
}

function mapUser(u: {
    id: string;
    name: string;
    email: string;
    image?: string | null;
    emailVerified?: boolean;
}) : DesktopUser {
    return {
        id: u.id,
        name: u.name,
        email: u.email,
        image: u.image ?? null,
        emailVerified: Boolean(u.emailVerified),
    };
}

export const useAuthStore = create<AuthState>((set, get) => ({
    user: null,
    isAuthenticated: false,
    isLoading: false,

    initializeSession: async () => {
        set({ isLoading: true });
        try {
            const res = await authClient.getSession();
            if(res?.data?.user) {
                set({ user: mapUser(res.data.user), isAuthenticated: true });
            } else {
                set({ user: null, isAuthenticated: false });
            }
        } catch {
            set({ user: null, isAuthenticated: false });
        } finally {
            set({ isLoading: false });
        }
    },

    login: async (email, password) => {
        try {
            const res = await authClient.signIn.email({ email, password });
            if(res?.error) {
                return { success: false, error: res.error.message || "Invalid email or password." };
            }
            if(res?.data?.user) {
                set({ user: mapUser(res.data.user), isAuthenticated: true });
            }
            return { success: true };
        } catch(err) {
            return { success: false, error: err instanceof Error ? err.message : "Sign in failed." };
        }
    },

    register: async (name, email, password) => {
        try {
            const res = await authClient.signUp.email({ name, email, password });
            if(res?.error) {
                return { success: false, error: res.error.message || "Failed to create account." };
            }
            if(res?.data?.user) {
                set({ user: mapUser(res.data.user), isAuthenticated: true });
            }
            return { success: true };
        } catch(err) {
            return { success: false, error: err instanceof Error ? err.message : 'Sign up failed.' };
        }
    },

    requestPasswordReset: async (email) => {
        try {
            const res = await authClient.requestPasswordReset({
                email,
                redirectTo: "ganegan://auth/reset-password",
            });
            if (res?.error) {
                return { success: false, error: res.error.message || 'Could not send reset email.' };
            }
            return { success: true };
        } catch(err) {
            return { success: false, error: err instanceof Error ? err.message : 'Request failed.' };
        }
    },

    resetPassword: async (newPassword, token) => {
        try {
            const res = await authClient.resetPassword({ newPassword, token });
            if (res?.error) {
                return { success: false, error: res.error.message || 'Password reset failed.' };
            }
            return { success: true };
        } catch (err) {
            return { success: false, error: err instanceof Error ? err.message : 'Reset failed.' };
        }
    },

    loginWithGoogle: async () => {
        try {
            const res = await authClient.signIn.social({
                provider: 'google',
                callbackURL: `${API_BASE_URL}/api/auth/desktop-callback`,
                disableRedirect: true,
            });
            const url = res?.data?.url || `${API_BASE_URL}/api/auth/sign-in/social`;
            if(res?.error) {
                return { success: false, error: res.error.message || 'Google sign-in failed.' };
            }
            await openUrl(url);
            return { success: true };
        } catch(err) {
            return { success: false, error: err instanceof Error ? err.message : 'Could not open browser.' };
        }
    },

    handleDeepLinkCallback: async (rawUrl) => {
        try {
            const parsed = new URL(rawUrl);
            if(parsed.protocol !== 'ganegan:') return;
            const token = parsed.searchParams.get('token');
            if(token && !parsed.pathname.includes('reset-password')) {
                setAuthToken(token);
            }
            await get().initializeSession();
        } catch {
            // ignore malformed deep-links URLs
        }
    },

    logout: async () => {
        try {
            await authClient.signOut();
        } finally {
            setAuthToken(null);
            set({ user: null, isAuthenticated: false });
        }
    },
}));
