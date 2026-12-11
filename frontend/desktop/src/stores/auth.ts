import { create } from "zustand";
import { openUrl } from "@tauri-apps/plugin-opener";
import { API_BASE_URL, authClient, setAuthToken } from "../lib/authClient";
import { useNavStore } from "./nav";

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
            const ticket = crypto.randomUUID();
            await openUrl(`${API_BASE_URL}/api/auth/desktop-google?ticket=${encodeURIComponent(ticket)}`);

            const deadline = Date.now() + 120_000;
            while (Date.now() < deadline) {
                if (get().isAuthenticated) return { success: true };
                await new Promise((r) => setTimeout(r, 1500));
                try {
                    const res = await fetch(`${API_BASE_URL}/api/auth/desktop-poll?ticket=${encodeURIComponent(ticket)}`);
                    if (res.ok) {
                        const data = (await res.json()) as { token?: string | null };
                        if (data.token) {
                            setAuthToken(data.token);
                            await get().initializeSession();
                            return { success: true };
                        }
                    }
                } catch {
                    // Retry until deadline
                }
            }
            return { success: false, error: 'Google sign-in timed out. Please try again.' };
        } catch(err) {
            return { success: false, error: err instanceof Error ? err.message : 'Could not open browser.' };
        }
    },

    handleDeepLinkCallback: async (rawUrl) => {
        try {
            const parsed = new URL(rawUrl);
            if(parsed.protocol !== 'ganegan:') return;
            if(parsed.pathname.includes('reset-password')) {
                const token = parsed.searchParams.get('token') ?? '';
                const error = parsed.searchParams.get('error') ?? undefined;
                useNavStore.getState().navigate({ name: 'reset-password', token, error });
                return;
            }
            const token = parsed.searchParams.get('token');
            if(token) {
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
