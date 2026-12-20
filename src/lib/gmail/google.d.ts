export {};
type ResponseToken = {
  access_token: string;
  scope: string;
  expires_in: number;
  error?: string;
};
declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initCodeClient(opts: {
            client_id: string;
            scope: string;
            include_granted_scopes: boolean;
            ux_mode: "popup";
            select_account: boolean;
            login_hint?: string;
            callback: (result: { code?: string; error?: string }) => void;
            error_callback: () => void;
          }): { requestCode(): void };
          initTokenClient(opts: {
            client_id: string;
            scope: string;
            include_granted_scopes: boolean;
            callback: (res: ResponseToken) => void;
            error_callback: () => void;
          }): {
            requestAccessToken(opts: { prompt: string; hint?: string }): void;
          };
          revoke(
            token: string,
            done: (result: { successful: boolean }) => void,
          ): void;
        };
      };
    };
  }
}
