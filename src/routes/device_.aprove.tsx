import { createFileRoute, redirect } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { Button } from "#/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "#/components/ui/card";

import { getSession } from "#/lib/auth.functions";
import { getAuthClient } from "#/lib/auth-client";
import { getRecognizedDeviceClient } from "#/lib/oauth.device.functions";

type DeviceRequestDetails = {
  client_id?: string;
  scope?: string;
  resource?: string | string[];
};

export const Route = createFileRoute("/device_/aprove")({
  validateSearch: (search: Record<string, unknown>) => ({
    user_code:
      typeof search.user_code === "string" ? search.user_code : "",
  }),

  beforeLoad: async ({ location }) => {
    const session = await getSession();

    if (!session) {
      const params = new URLSearchParams(location.searchStr);
      const code = params.get("user_code");

      const destination = code
        ? `/device?user_code=${encodeURIComponent(code)}`
        : "/device";

      throw redirect({
        to: "/sign-in",
        search: {
          redirect: destination,
        },
      });
    }

    return { session };
  },

  component: DeviceApprovalPage,
});

const scopeDescriptions: Record<string, string> = {
  openid: "Identificar sua conta de forma segura.",
  profile: "Consultar informações básicas do seu perfil.",
  email: "Consultar seu endereço de e-mail.",
  offline_access: "Manter o acesso por meio de tokens de renovação.",
  "linkptt:access": "Acessar os recursos protegidos do LinkPTT.",
};

function DeviceApprovalPage() {
  const { user_code: userCode } = Route.useSearch();

  const [request, setRequest] = useState<DeviceRequestDetails | null>(null);
  const [clientName, setClientName] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadRequest() {
      setLoading(true);
      setError(null);

      try {
        if (!userCode) {
          throw new Error("Código do dispositivo não informado.");
        }

        const client = await getAuthClient();

        const result = await client.device({
          query: {
            user_code: userCode,
          },
        });

        if (result.error || !result.data) {
          throw new Error(
            result.error?.error_description ?? "Solicitação inválida ou expirada.",
          );
        }

        const details =
          result.data as unknown as DeviceRequestDetails;

        if (!details.client_id) {
          throw new Error(
            "Não foi possível identificar o aplicativo solicitante.",
          );
        }

        if (!active) {
          return;
        }

        setRequest(details);

        const recognized = await getRecognizedDeviceClient({
          data: {
            clientId: details.client_id,
          },
        });

        if (active) {
          setClientName(recognized?.name ?? null);
        }
      } catch (cause) {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Não foi possível carregar a solicitação.",
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadRequest();

    return () => {
      active = false;
    };
  }, [userCode]);

  async function decide(action: "approve" | "deny") {
    setProcessing(true);
    setError(null);

    try {
      const client = await getAuthClient();

      const result =
        action === "approve"
          ? await client.device.approve({ userCode })
          : await client.device.deny({ userCode });

      if (result.error) {
        throw new Error(
          result.error.error_description ?? "Não foi possível processar a decisão.",
        );
      }

      window.location.assign("/account");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível comunicar sua decisão.",
      );
    } finally {
      setProcessing(false);
    }
  }

  const scopes = (request?.scope ?? "")
    .split(/\s+/)
    .filter(Boolean);

  const resources = request?.resource
    ? Array.isArray(request.resource)
      ? request.resource
      : [request.resource]
    : [];

  const canApprove = clientName === "LinkPTT Mobile";
  const canDeny = request !== null;

  return (
    <main className="flex min-h-svh items-center justify-center bg-muted/40 p-6">
      <Card className="w-full max-w-lg">
        <CardHeader className="space-y-2">
          <div className="text-sm font-semibold tracking-widest text-muted-foreground">
            FIELDLINK IDENTITY
          </div>

          <CardTitle className="text-2xl">
            Autorizar dispositivo
          </CardTitle>

          <CardDescription>
            Revise a solicitação antes de conceder acesso à sua conta.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          {loading ? (
            <p className="text-sm text-muted-foreground">
              Consultando solicitação...
            </p>
          ) : error && !request ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : (
            <>
              <section className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  Aplicativo solicitante
                </p>

                <p className="text-lg font-semibold">
                  {clientName ?? "Aplicativo não reconhecido"}
                </p>

                {!clientName && (
                  <p className="text-sm text-destructive">
                    Este cliente não está cadastrado como uma aplicação
                    reconhecida do LinkPTT.
                  </p>
                )}
              </section>

              <section className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  Código apresentado
                </p>

                <p className="rounded-md border bg-muted/40 p-3 font-mono text-center text-lg tracking-widest">
                  {userCode}
                </p>
              </section>

              <section className="space-y-3">
                <h3 className="font-semibold">
                  Permissões solicitadas
                </h3>

                {scopes.length > 0 ? (
                  scopes.map((scope) => (
                    <div
                      key={scope}
                      className="flex items-start gap-3 rounded-md border p-3"
                    >
                      <span className="mt-0.5 text-primary" aria-hidden="true">
                        ✓
                      </span>

                      <div>
                        <p className="font-medium">{scope}</p>
                        <p className="text-sm text-muted-foreground">
                          {scopeDescriptions[scope] ??
                            "Permissão solicitada pela aplicação."}
                        </p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Nenhuma permissão informada.
                  </p>
                )}
              </section>

              <section className="space-y-2">
                <h3 className="font-semibold">Recursos</h3>

                {resources.length > 0 ? (
                  resources.map((resource) => (
                    <code
                      key={resource}
                      className="block break-all rounded-md border bg-muted/40 p-3 text-sm"
                    >
                      {resource}
                    </code>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Nenhum recurso informado.
                  </p>
                )}
              </section>

              <div className="rounded-md border p-3 text-sm">
                <strong>Atenção:</strong> autorize somente se você estiver
                configurando este dispositivo e o código exibido nesta
                tela corresponder ao código apresentado nele. Nunca aprove
                uma solicitação inesperada.
              </div>
            </>
          )}

          {error && request && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <div className="space-y-3">
            <Button
              className="w-full"
              disabled={loading || processing || !canApprove}
              onClick={() => decide("approve")}
            >
              {processing ? "Processando..." : "Autorizar dispositivo"}
            </Button>

            <Button
              className="w-full"
              variant="outline"
              disabled={loading || processing || !canDeny}
              onClick={() => decide("deny")}
            >
              Não autorizar
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
