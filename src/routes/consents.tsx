import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

import { Button } from "#/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "#/components/ui/card";

import { getAuthClient } from "#/lib/auth-client";
import { getOAuthConsentDetails } from "#/lib/oauth.consent.functions";

export const Route = createFileRoute("/consents")({
  loader: ({ location }) =>
    getOAuthConsentDetails({
      data: {
        search: location.searchStr,
      },
    }),

  component: ConsentPage,
});

const scopeDescriptions: Record<string, string> = {
  openid: "Identificar sua conta de forma segura.",
  profile: "Consultar seu nome e informações básicas do perfil.",
  email: "Consultar seu endereço de e-mail e seu status de verificação.",
  offline_access: "Manter o acesso autorizado por meio de tokens de renovação.",
  "linkptt:access": "Acessar os recursos protegidos do LinkPTT.",
};

function ConsentPage() {
  const request = Route.useLoaderData();

  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleConsent(accept: boolean) {
    setPending(true);
    setError(null);

    try {
      const client = await getAuthClient();

      const result = await client.oauth2.consent({
        accept,
      });

      if (result.error) {
        setError(
          result.error.message ?? "Não foi possível processar sua decisão.",
        );
        setPending(false);
      }

      // Em caso de sucesso, o oauthProviderClient conduz o navegador
      // ao próximo destino do fluxo OAuth.
    } catch {
      setError("Não foi possível comunicar sua decisão ao Identity.");
      setPending(false);
    }
  }

  if (request.status !== "ready") {
    return (
      <main className="flex min-h-svh items-center justify-center bg-muted/40 p-6">
        <Card className="w-full max-w-lg">
          <CardHeader>
            <CardTitle>Solicitação indisponível</CardTitle>
            <CardDescription>
              Não foi possível validar esta solicitação de autorização.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <p role="alert" className="text-sm text-destructive">
              {request.message}
            </p>

            <Button
              variant="outline"
              className="w-full"
              render={() => <Link to="/account">Voltar para minha conta</Link>}
            ></Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <main className="flex min-h-svh items-center justify-center bg-muted/40 p-6">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <div className="mb-2 text-sm font-semibold tracking-widest text-muted-foreground">
            FIELDLINK IDENTITY
          </div>

          <CardTitle className="text-2xl">Autorizar aplicação</CardTitle>

          <CardDescription>
            Uma aplicação está solicitando acesso à sua identidade. Revise
            cuidadosamente as informações antes de continuar.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          <section className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Aplicação solicitante
            </p>

            <p className="text-lg font-semibold">{request.client.name}</p>

            {request.client.uri && (
              <p className="break-all text-sm text-muted-foreground">
                Site informado pela aplicação: {request.client.uri}
              </p>
            )}

            <p className="text-xs text-muted-foreground">
              O nome e o site são informações declaradas pela aplicação, não uma
              confirmação de que sua identidade foi verificada.
            </p>
          </section>

          <section className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Destino da autorização
            </p>

            <p className="break-all rounded-md border bg-muted/40 p-3 font-mono text-sm">
              {request.redirectDestination}
            </p>
          </section>

          <section className="space-y-3">
            <div>
              <h3 className="font-semibold">Permissões solicitadas</h3>

              <p className="text-sm text-muted-foreground">
                A aplicação deseja acessar os seguintes recursos:
              </p>
            </div>

            {request.scopes.length > 0 ? (
              <div className="space-y-3">
                {request.scopes.map((scope) => (
                  <div
                    key={scope}
                    className="flex items-start gap-3 rounded-md border p-3"
                  >
                    <span aria-hidden="true" className="mt-0.5 text-primary">
                      ✓
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{scope}</p>

                      <p className="text-sm text-muted-foreground">
                        {scopeDescriptions[scope] ??
                          "Permissão solicitada pela aplicação."}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Nenhuma permissão foi informada.
              </p>
            )}
          </section>

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <div className="space-y-3">
            <Button
              className="w-full"
              disabled={pending}
              onClick={() => handleConsent(true)}
            >
              {pending ? "Processando..." : "Autorizar acesso"}
            </Button>

            <Button
              className="w-full"
              variant="outline"
              disabled={pending}
              onClick={() => handleConsent(false)}
            >
              Não autorizar
            </Button>
          </div>

          <p className="text-xs text-muted-foreground">
            Você poderá revisar e revogar as autorizações concedidas
            posteriormente nas configurações da sua conta.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
