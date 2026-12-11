import { useState } from "react";
import {
  createFileRoute,
  Link,
  redirect,
} from "@tanstack/react-router";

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
  createLocalOAuthTestClient,
  getOAuthAdminAccess,
} from "#/lib/oauth.admin.functions";

export const Route = createFileRoute("/oauth-clients")({
  beforeLoad: async () => {
    const session = await getSession();

    if (!session) {
      throw redirect({ to: "/sign-in" });
    }
  },

  loader: () => getOAuthAdminAccess(),

  component: OAuthClientsPage,
});

function OAuthClientsPage() {
  const isAdmin = Route.useLoaderData();

  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [clientId, setClientId] = useState<string | null>(null);
  const [redirectURI, setRedirectURI] = useState<string | null>(null);

  async function handleCreate() {
    setPending(true);
    setError(null);

    try {
      const result = await createLocalOAuthTestClient();

      setClientId(result.clientId);
      setRedirectURI(result.redirectURI);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível registrar o cliente OAuth.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="min-h-svh bg-muted/40 p-6">
      <div className="mx-auto w-full max-w-2xl space-y-6">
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
            Gerenciamento das aplicações autorizadas a utilizar o
            Fieldlink Identity.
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
                onClick={handleCreate}
                disabled={pending || clientId !== null}
              >
                {pending
                  ? "Registrando..."
                  : clientId
                    ? "Cliente registrado"
                    : "Registrar cliente de teste"}
              </Button>

              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}

              {clientId && (
                <div className="space-y-3 rounded-md border bg-muted/40 p-4">
                  <p className="font-medium text-sm">
                    Cliente registrado com sucesso
                  </p>

                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">
                      Client ID
                    </p>

                    <code className="block break-all text-sm">
                      {clientId}
                    </code>
                  </div>

                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">
                      Redirect URI
                    </p>

                    <code className="block break-all text-sm">
                      {redirectURI}
                    </code>
                  </div>

                  <p className="text-xs text-muted-foreground">
                    Este cliente é público e não possui client secret.
                    Sua segurança depende do uso de PKCE.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </main>
  );
}
