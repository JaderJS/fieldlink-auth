import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useState } from "react";

import { Button } from "#/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "#/components/ui/card";

import { getSession } from "#/lib/auth.functions";
import {
  createFieldlinkWebOAuthClient,
  createLinkPTTDashboardOAuthClient,
  createLinkPTTMobileOAuthClient,
  createLinkPTTTerminalOAuthClient,
  createLocalOAuthTestClient,
  getOAuthAdminAccess,
} from "#/lib/oauth.admin.functions";

export const Route = createFileRoute("/oauth-clients")({
  beforeLoad: async () => {
    const session = await getSession();

    if (!session) {
      throw redirect({
        to: "/sign-in",
        search: { redirect: "/oauth-clients" },
      });
    }
  },

  loader: () => getOAuthAdminAccess(),

  component: OAuthClientsPage,
});

function OAuthClientsPage() {
  const isAdmin = Route.useLoaderData();

  const [testPending, setTestPending] = useState(false);
  const [testError, setTestError] = useState<string | null>(null);
  const [testClientId, setTestClientId] = useState<string | null>(null);
  const [testRedirectURI, setTestRedirectURI] = useState<string | null>(null);

  const [dashboardPending, setDashboardPending] = useState(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const [dashboardResult, setDashboardResult] = useState<{
    clientId: string;
    clientSecret: string | null;
    redirectURI: string;
    reused: boolean;
  } | null>(null);

  const [terminalPending, setTerminalPending] = useState(false);
  const [terminalError, setTerminalError] = useState<string | null>(null);
  const [terminalResult, setTerminalResult] = useState<{
    clientId: string;
    clientSecret: string | null;
    redirectURI: string;
    reused: boolean;
  } | null>(null);

  const [mobilePending, setMobilePending] = useState(false);
  const [mobileError, setMobileError] = useState<string | null>(null);
  const [mobileResult, setMobileResult] = useState<{
    clientId: string;
    reused: boolean;
  } | null>(null);

  const [fieldlinkPending, setFieldlinkPending] = useState(false);
  const [fieldlinkError, setFieldlinkError] = useState<string | null>(null);
  const [fieldlinkResult, setFieldlinkResult] = useState<{
    clientId: string;
    clientSecret: string | null;
    redirectURIs: string[];
    reused: boolean;
  } | null>(null);

  async function handleCreateTestClient() {
    setTestPending(true);
    setTestError(null);

    try {
      const result = await createLocalOAuthTestClient();

      setTestClientId(result.clientId);
      setTestRedirectURI(result.redirectURI);
    } catch (cause) {
      setTestError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível registrar o cliente OAuth.",
      );
    } finally {
      setTestPending(false);
    }
  }

  async function handleCreateDashboardClient() {
    setDashboardPending(true);
    setDashboardError(null);

    try {
      const result = await createLinkPTTDashboardOAuthClient();
      setDashboardResult(result);
    } catch (cause) {
      setDashboardError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível registrar o cliente do Dashboard.",
      );
    } finally {
      setDashboardPending(false);
    }
  }

  async function handleCreateTerminalClient() {
    setTerminalPending(true);
    setTerminalError(null);

    try {
      const result = await createLinkPTTTerminalOAuthClient();
      setTerminalResult(result);
    } catch (cause) {
      setTerminalError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível registrar o cliente Terminal.",
      );
    } finally {
      setTerminalPending(false);
    }
  }

  async function handleCreateMobileClient() {
    setMobilePending(true);
    setMobileError(null);

    try {
      const result = await createLinkPTTMobileOAuthClient();
      setMobileResult(result);
    } catch (cause) {
      setMobileError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível registrar o cliente Mobile.",
      );
    } finally {
      setMobilePending(false);
    }
  }

  async function handleCreateFieldlinkClient() {
    setFieldlinkPending(true);
    setFieldlinkError(null);

    try {
      const result = await createFieldlinkWebOAuthClient();
      setFieldlinkResult(result);
    } catch (cause) {
      console.error("[OAuth] Erro ao registrar Fieldlink Web:", cause);

      const message = cause instanceof Error ? cause.message.trim() : "";

      setFieldlinkError(
        message ||
          "Falha ao registrar o cliente Fieldlink Web. Confira o log do servidor Identity.",
      );
    } finally {
      setFieldlinkPending(false);
    }
  }

  return (
    <main className="min-h-svh bg-muted/40 p-6">
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <div>
          <Link
            to="/account"
            className="text-sm text-muted-foreground underline underline-offset-4"
          >
            Voltar para minha conta
          </Link>

          <h1 className="mt-4 text-3xl font-bold tracking-tight">
            Clientes OAuth
          </h1>

          <p className="mt-2 text-muted-foreground">
            Gerenciamento das aplicações autorizadas a utilizar o Fieldlink
            Identity.
          </p>
        </div>

        {!isAdmin ? (
          <Card>
            <CardHeader>
              <CardTitle>Acesso administrativo necessário</CardTitle>
              <CardDescription>
                Sua conta não está autorizada a gerenciar clientes OAuth.
              </CardDescription>
            </CardHeader>
          </Card>
        ) : (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Cliente de teste</CardTitle>
                <CardDescription>
                  Registra uma aplicação pública nativa para validar o fluxo
                  Authorization Code com PKCE.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-5">
                <div className="space-y-2 text-sm">
                  <p>
                    <strong>Nome:</strong> Fieldlink Identity OAuth Playground
                  </p>

                  <p>
                    <strong>Redirect URI:</strong>{" "}
                    http://127.0.0.1:43117/callback
                  </p>

                  <p>
                    <strong>Autenticação:</strong> Public Client
                  </p>

                  <p>
                    <strong>PKCE:</strong> S256 obrigatório
                  </p>
                </div>

                <Button
                  onClick={handleCreateTestClient}
                  disabled={testPending || testClientId !== null}
                >
                  {testPending
                    ? "Registrando..."
                    : testClientId
                      ? "Cliente registrado"
                      : "Registrar cliente de teste"}
                </Button>

                {testError && (
                  <p role="alert" className="text-sm text-destructive">
                    {testError}
                  </p>
                )}

                {testClientId && (
                  <div className="space-y-3 rounded-md border bg-muted/40 p-4">
                    <p className="font-medium text-sm">
                      Cliente registrado com sucesso
                    </p>

                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">Client ID</p>
                      <code className="block break-all text-sm">
                        {testClientId}
                      </code>
                    </div>

                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">
                        Redirect URI
                      </p>
                      <code className="block break-all text-sm">
                        {testRedirectURI}
                      </code>
                    </div>

                    <p className="text-xs text-muted-foreground">
                      Este cliente é público e não possui client secret. Sua
                      segurança depende do uso de PKCE.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>LinkPTT Dashboard</CardTitle>
                <CardDescription>
                  Registra o Dashboard como uma aplicação web confidencial
                  autorizada a acessar a API do LinkPTT.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-5">
                <div className="space-y-3 text-sm">
                  <p>
                    <strong>Application Type:</strong> Web
                  </p>

                  <p>
                    <strong>Autenticação:</strong> Client Secret Basic
                  </p>

                  <p>
                    <strong>Grant:</strong> Authorization Code + Refresh Token
                  </p>

                  <p>
                    <strong>PKCE:</strong> S256 obrigatório
                  </p>

                  <div className="space-y-1">
                    <p className="font-medium">Redirect URI</p>
                    <code className="block break-all rounded-md bg-muted p-2">
                      https://linkptt-dashboard.fieldlink.net.br/auth/callback
                    </code>
                  </div>

                  <div className="space-y-1">
                    <p className="font-medium">Resource</p>
                    <code className="block break-all rounded-md bg-muted p-2">
                      https://linkptt.fieldlink.net.br
                    </code>
                  </div>

                  <div className="space-y-1">
                    <p className="font-medium">Scopes</p>
                    <code className="block break-all rounded-md bg-muted p-2">
                      openid profile email offline_access linkptt:access
                    </code>
                  </div>
                </div>

                <Button
                  onClick={handleCreateDashboardClient}
                  disabled={dashboardPending || dashboardResult !== null}
                >
                  {dashboardPending
                    ? "Registrando..."
                    : dashboardResult
                      ? "Cliente já cadastrado"
                      : "Registrar LinkPTT Dashboard"}
                </Button>

                {dashboardError && (
                  <p role="alert" className="text-sm text-destructive">
                    {dashboardError}
                  </p>
                )}

                {dashboardResult && (
                  <div className="space-y-4 rounded-md border bg-muted/40 p-4">
                    <p className="font-medium text-sm">
                      {dashboardResult.reused
                        ? "Cliente existente localizado"
                        : "Cliente registrado com sucesso"}
                    </p>

                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">Client ID</p>
                      <code className="block break-all text-sm">
                        {dashboardResult.clientId}
                      </code>
                    </div>

                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">
                        Redirect URI
                      </p>
                      <code className="block break-all text-sm">
                        {dashboardResult.redirectURI}
                      </code>
                    </div>

                    {dashboardResult.clientSecret ? (
                      <div className="space-y-2">
                        <p className="text-sm font-medium">Client Secret</p>

                        <code className="block break-all rounded-md border bg-background p-3 text-sm select-all">
                          {dashboardResult.clientSecret}
                        </code>

                        <p className="text-xs text-muted-foreground">
                          Guarde este segredo em um local seguro. Ele será
                          necessário na configuração do Dashboard e não será
                          disponibilizado novamente por esta operação.
                        </p>
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        O cliente já existia. O segredo original não pode ser
                        recuperado por esta operação. Será necessário realizar
                        uma rotação de credenciais caso ele não esteja
                        disponível.
                      </p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>LinkPTT Terminal</CardTitle>
                <CardDescription>
                  Registra o Terminal como uma aplicação web confidencial
                  autorizada a acessar a API do LinkPTT.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="space-y-2 text-sm">
                  <p>
                    <strong>Application Type:</strong> Web
                  </p>

                  <p>
                    <strong>Autenticação:</strong> Client Secret Basic
                  </p>

                  <p>
                    <strong>Grant:</strong> Authorization Code + Refresh Token
                  </p>

                  <p>
                    <strong>PKCE:</strong> S256 obrigatório
                  </p>

                  <div>
                    <strong>Redirect URI:</strong>
                    <code className="block break-all rounded-md bg-muted p-2">
                      https://linkptt-terminal.fieldlink.net.br/auth/callback
                    </code>
                  </div>
                </div>

                <Button
                  onClick={handleCreateTerminalClient}
                  disabled={terminalPending || terminalResult !== null}
                >
                  {terminalPending
                    ? "Registrando..."
                    : terminalResult
                      ? "Cliente registrado"
                      : "Registrar LinkPTT Terminal"}
                </Button>

                {terminalError && (
                  <p role="alert" className="text-sm text-destructive">
                    {terminalError}
                  </p>
                )}

                {terminalResult && (
                  <div className="space-y-3 rounded-md border bg-muted/40 p-4">
                    <p className="font-medium">
                      {terminalResult.reused
                        ? "Cliente existente localizado"
                        : "Cliente registrado com sucesso"}
                    </p>

                    <div>
                      <p className="text-xs text-muted-foreground">Client ID</p>
                      <code className="block break-all">
                        {terminalResult.clientId}
                      </code>
                    </div>

                    {terminalResult.clientSecret ? (
                      <div>
                        <p className="text-xs text-muted-foreground">
                          Client Secret
                        </p>
                        <code className="block break-all rounded-md border bg-background p-3">
                          {terminalResult.clientSecret}
                        </code>
                        <p className="mt-2 text-xs text-muted-foreground">
                          Salve este segredo agora. Ele não será exibido
                          novamente.
                        </p>
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        O cliente já existia. O segredo original não pode ser
                        recuperado.
                      </p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>LinkPTT Mobile</CardTitle>
                <CardDescription>
                  Registra o aplicativo mobile como cliente OAuth público
                  nativo, utilizando Device Authorization Grant.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-5">
                <div className="space-y-2 text-sm">
                  <p>
                    <strong>Application Type:</strong> Native
                  </p>

                  <p>
                    <strong>Autenticação:</strong> Public Client (none)
                  </p>

                  <p>
                    <strong>Grant:</strong> Device Code + Refresh Token
                  </p>

                  <p>
                    <strong>Resource:</strong> LinkPTT API
                  </p>

                  <p>
                    <strong>Client Secret:</strong> Não utilizado
                  </p>

                  <div>
                    <strong>Scopes:</strong>
                    <code className="mt-1 block break-all rounded-md bg-muted p-2">
                      openid profile email offline_access linkptt:access
                    </code>
                  </div>
                </div>

                <Button
                  onClick={handleCreateMobileClient}
                  disabled={mobilePending || mobileResult !== null}
                >
                  {mobilePending
                    ? "Registrando..."
                    : mobileResult
                      ? "Cliente registrado"
                      : "Registrar LinkPTT Mobile"}
                </Button>

                {mobileError && (
                  <p role="alert" className="text-sm text-destructive">
                    {mobileError}
                  </p>
                )}

                {mobileResult && (
                  <div className="space-y-3 rounded-md border bg-muted/40 p-4">
                    <p className="font-medium text-sm">
                      {mobileResult.reused
                        ? "Cliente existente localizado"
                        : "Cliente registrado com sucesso"}
                    </p>

                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">Client ID</p>
                      <code className="block break-all text-sm">
                        {mobileResult.clientId}
                      </code>
                    </div>

                    <p className="text-xs text-muted-foreground">
                      Este é um cliente público. Não existe Client Secret para
                      armazenar no aplicativo.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Fieldlink Web</CardTitle>
                <CardDescription>
                  Registra o frontend Fieldlink como uma aplicação web
                  confidencial, utilizando o Identity Provider central.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-5">
                <div className="space-y-2 text-sm">
                  <p>
                    <strong>Application Type:</strong> Web
                  </p>

                  <p>
                    <strong>Autenticação:</strong> Client Secret Basic
                  </p>

                  <p>
                    <strong>Grant:</strong> Authorization Code + Refresh Token
                  </p>

                  <p>
                    <strong>PKCE:</strong> S256 obrigatório
                  </p>

                  <div className="space-y-1">
                    <strong>Redirect URIs:</strong>

                    <code className="block break-all rounded-md bg-muted p-2">
                      https://app.fieldlink.net.br/auth/callback
                    </code>

                    <code className="block break-all rounded-md bg-muted p-2">
                      http://localhost:3000/auth/callback
                    </code>
                  </div>

                  <div className="space-y-1">
                    <strong>Resource:</strong>

                    <code className="block break-all rounded-md bg-muted p-2">
                      https://server.fieldlink.net.br
                    </code>
                  </div>

                  <div className="space-y-1">
                    <strong>Scopes:</strong>

                    <code className="block break-all rounded-md bg-muted p-2">
                      openid profile email offline_access fieldlink:access
                    </code>
                  </div>
                </div>

                <Button
                  onClick={handleCreateFieldlinkClient}
                  disabled={fieldlinkPending || fieldlinkResult !== null}
                >
                  {fieldlinkPending
                    ? "Registrando..."
                    : fieldlinkResult
                      ? "Cliente registrado"
                      : "Registrar Fieldlink Web"}
                </Button>

                {fieldlinkError && (
                  <p role="alert" className="text-sm text-destructive">
                    {fieldlinkError}
                  </p>
                )}

                {fieldlinkResult && (
                  <div className="space-y-4 rounded-md border bg-muted/40 p-4">
                    <p className="font-medium text-sm">
                      {fieldlinkResult.reused
                        ? "Cliente existente localizado"
                        : "Cliente registrado com sucesso"}
                    </p>

                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">Client ID</p>
                      <code className="block break-all text-sm select-all">
                        {fieldlinkResult.clientId}
                      </code>
                    </div>

                    {fieldlinkResult.clientSecret ? (
                      <div className="space-y-2">
                        <p className="text-sm font-medium">Client Secret</p>

                        <code className="block break-all rounded-md border bg-background p-3 text-sm select-all">
                          {fieldlinkResult.clientSecret}
                        </code>

                        <p className="text-xs text-muted-foreground">
                          Salve este segredo agora. Ele será exibido somente
                          nesta criação e não poderá ser recuperado por esta
                          operação.
                        </p>
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        O cliente já existia. O segredo original não pode ser
                        recuperado. Será necessário rotacionar as credenciais
                        caso elas não estejam disponíveis.
                      </p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </main>
  );
}
