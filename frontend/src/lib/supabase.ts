import {
  getAuthToken,
  getAuthUser,
  getAuthSession,
  clearAuthSession,
  logout,
  authHeaders,
  AuthUser,
  AuthSession
} from "./auth";

/**
 * Backward compatibility adapter for components transitioning from Supabase Auth
 * to SprintHire Custom JWT Authentication.
 */
export const supabase = {
  auth: {
    getSession: async () => {
      const session = getAuthSession();
      if (!session) {
        return { data: { session: null }, error: null };
      }
      return {
        data: {
          session: {
            access_token: session.access_token,
            token_type: session.token_type || "bearer",
            user: {
              id: String(session.user.id),
              email: session.user.email,
              user_metadata: {
                role: session.user.role,
                full_name: session.user.full_name
              }
            }
          }
        },
        error: null
      };
    },
    getUser: async () => {
      const user = getAuthUser();
      if (!user) return { data: { user: null }, error: null };
      return {
        data: {
          user: {
            id: String(user.id),
            email: user.email,
            user_metadata: {
              role: user.role,
              full_name: user.full_name
            }
          }
        },
        error: null
      };
    },
    signOut: async () => {
      clearAuthSession();
      return { error: null };
    }
  }
};

export {
  getAuthToken,
  getAuthUser,
  getAuthSession,
  clearAuthSession,
  logout,
  authHeaders
};
export type { AuthUser, AuthSession };
