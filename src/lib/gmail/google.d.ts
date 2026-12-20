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
        id: {
          initialize(opts: {
            client_id: string;
            callback: (r: { credential: string }) => void;
          }): void;
          renderButton(
            el: HTMLElement,
            opts: { theme: string; size: string },
          ): void;
          disableAutoSelect(): void;
        };
      };
    };
  }
}
