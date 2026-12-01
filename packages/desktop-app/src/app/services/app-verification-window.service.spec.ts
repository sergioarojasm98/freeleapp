import { AppVerificationWindowService } from "./app-verification-window.service";

/**
 * The browser sign-in (authorization code + PKCE) runs through Node modules the renderer gets with window.require.
 * These fakes stand in for them: `http` hands the loopback callback handler to the test, `https` answers the token
 * exchange, `crypto` only has to produce strings.
 */
class FakeNode {
  callback: (url: string) => void = null;

  modules = {
    crypto: {
      randomBytes: () => ({ toString: () => "random" }),
      createHash: () => ({ update: () => ({ digest: () => "challenge" }) }),
    },
    http: {
      createServer: (handler) => {
        this.callback = (url) => handler({ url }, { writeHead: () => {}, end: () => {} });
        return { on: () => {}, close: () => {}, address: () => ({ port: 4321 }), listen: (_port, _host, ready) => ready() };
      },
    },
    https: {
      request: (_options, onResponse) => ({
        on: () => {},
        write: () => {},
        end: () =>
          onResponse({
            statusCode: 200,
            setEncoding: () => {},
            on: (event, listener) => {
              if (event === "data") {
                listener(JSON.stringify({ accessToken: "access", expiresIn: 3600, refreshToken: "refresh" }));
              } else if (event === "end") {
                listener();
              }
            },
          }),
      }),
    },
  };
}

describe("AppVerificationWindowService browser sign-in notice", () => {
  const client = { clientId: "id", clientSecret: "secret", clientSecretExpiresAt: 0 };
  let node: FakeNode;
  let toaster: { toast: jasmine.Spy };
  let notice: { dismiss: jasmine.Spy };
  let service: AppVerificationWindowService;
  let visibility: DocumentVisibilityState;
  let originalRequire: any;

  beforeEach(() => {
    node = new FakeNode();
    originalRequire = (window as any).require;
    (window as any).require = (name: string) => node.modules[name];
    visibility = "visible";
    spyOnProperty(document, "visibilityState").and.callFake(() => visibility);
    notice = { dismiss: jasmine.createSpy("dismiss") };
    toaster = { toast: jasmine.createSpy("toast").and.returnValue(notice) };
    const windowService = { openExternalUrl: jasmine.createSpy("openExternalUrl") };
    service = new AppVerificationWindowService(windowService as any, toaster as any, null);
  });

  afterEach(() => {
    (window as any).require = originalRequire;
  });

  it("shows the notice while the browser is open and removes it once the sign-in is back", async () => {
    const signIn = service.signInWithAuthorizationCode("us-east-1", client, ["sso:account:access"]);

    expect(toaster.toast).toHaveBeenCalledWith("Continue the AWS sign-in in your browser.", jasmine.anything(), "AWS SSO");
    expect(notice.dismiss).not.toHaveBeenCalled();

    node.callback("/oauth/callback?code=abc&state=random");
    const tokens = await signIn;

    expect(tokens.accessToken).toBe("access");
    expect(notice.dismiss).toHaveBeenCalled();
  });

  it("removes the notice when the sign-in fails too", async () => {
    const signIn = service.signInWithAuthorizationCode("us-east-1", client, ["sso:account:access"]);
    node.callback("/oauth/callback?error=access_denied&state=random");

    await expectAsync(signIn).toBeRejectedWithError(/access_denied/);
    expect(notice.dismiss).toHaveBeenCalled();
  });

  it("shows no notice when the window is hidden, as when a renewal runs from the menu bar", async () => {
    visibility = "hidden";
    const signIn = service.signInWithAuthorizationCode("us-east-1", client, ["sso:account:access"]);
    node.callback("/oauth/callback?code=abc&state=random");

    expect((await signIn).accessToken).toBe("access");
    expect(toaster.toast).not.toHaveBeenCalled();
  });
});
