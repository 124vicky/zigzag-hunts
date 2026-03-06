type SessionTokens = {
  token: string;
  refreshToken: string;
};

type RefreshHandler = () => Promise<string | null>;

let sessionTokens: SessionTokens | null = null;
let refreshHandler: RefreshHandler | null = null;
let inflightRefresh: Promise<string | null> | null = null;

export function setSessionTokens(tokens: SessionTokens | null) {
  sessionTokens = tokens;
}

export function getSessionTokens() {
  return sessionTokens;
}

export function setRefreshHandler(handler: RefreshHandler | null) {
  refreshHandler = handler;
}

export async function tryRefreshAccessToken() {
  if (!sessionTokens?.refreshToken || !refreshHandler) {
    return null;
  }

  if (inflightRefresh) {
    return inflightRefresh;
  }

  inflightRefresh = refreshHandler().finally(() => {
    inflightRefresh = null;
  });

  return inflightRefresh;
}
