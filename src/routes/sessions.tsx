import { useState } from "react";
import {
  createFileRoute,
  redirect,
  useRouter,
  Link,
} from "@tanstack/react-router";

import { Button } from "#/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "#/components/ui/card";
import { Separator } from "#/components/ui/separator";

import { getSession } from "#/lib/auth.functions";
import {
  getAccountSessions,
  revokeAccountSession,
  revokeOtherAccountSessions,
} from "#/lib/session.functions";

export const Route = createFileRoute("/sessions")({
  beforeLoad: async () => {
    const current = await getSession();

    if (!current) {
      throw redirect({ to: "/sign-in" });
    }
  },

  loader: () => getAccountSessions(),

  component: SessionsPage,
});

function describeDevice(userAgent: string | null): string {
  if (!userAgent) {
    return "Dispositivo não identificado";
  }

  let browser = "Navegador desconhecido";
  let platform = "Sistema desconhecido";

  if (userAgent.includes("Edg/")) browser = "Microsoft Edge";
  else if (userAgent.includes("Firefox/")) browser = "Firefox";
  else if (userAgent.includes("Chrome/")) browser = "Google Chrome";
  else if (userAgent.includes("Safari/")) browser = "Safari";

  if (userAgent.includes("Android")) platform = "Android";
  else if (userAgent.includes("iPhone") || userAgent.includes("iPad")) {
    platform = "iOS";
  } else if (userAgent.includes("Windows")) {
    platform = "Windows";
  } else if (userAgent.includes("Mac OS")) {
    platform = "macOS";
  } else if (userAgent.includes("Linux")) {
    platform = "Linux";
  }

  return `${browser} · ${platform}`;
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function SessionsPage() {
  const { sessions } = Route.useLoaderData();
  const router = useRouter();

  const [pendingSessionId, setPendingSessionId] = useState<string | null>(
    null,
  );
  const [pendingOthers, setPendingOthers] = useState(false);
  const [confirmOthers, setConfirmOthers] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const otherSessions = sessions.filter((item) => !item.isCurrent);

  async function handleRevokeSession(sessionId: string) {
    setPendingSessionId(sessionId);
    setError(null);

    try {
      await revokeAccountSession({
        data: { sessionId },
      });

      await router.invalidate();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível encerrar a sessão.",
      );
    } finally {
      setPendingSessionId(null);
    }
  }

  async function handleRevokeOthers() {
    setPendingOthers(true);
    setError(null);

    try {
      await revokeOtherAccountSessions();

      setConfirmOthers(false);

      await router.invalidate();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível encerrar as demais sessões.",
      );
    } finally {
      setPendingOthers(false);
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
            Dispositivos e sessões
          </h1>

          <p className="mt-2 text-muted-foreground">
            Visualize e controle os dispositivos que possuem acesso à sua
            identidade Fieldlink.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Sessões ativas</CardTitle>
            <CardDescription>
              Cada sessão representa uma autenticação ativa em um navegador
              ou dispositivo.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            {sessions.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhuma sessão ativa encontrada.
              </p>
            ) : (
              sessions.map((item) => (
                <div key={item.id} className="space-y-3">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium">
                          {describeDevice(item.userAgent)}
                        </p>

                        {item.isCurrent && (
                          <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                            Sessão atual
                          </span>
                        )}
                      </div>

                      <div className="space-y-1 text-sm text-muted-foreground">
                        <p>
                          IP: {item.ipAddress ?? "Não identificado"}
                        </p>

                        <p>
                          Criada em: {formatDate(item.createdAt)}
                        </p>

                        <p>
                          Última atualização: {formatDate(item.updatedAt)}
                        </p>

                        <p>
                          Expira em: {formatDate(item.expiresAt)}
                        </p>
                      </div>
                    </div>



                    {!item.isCurrent && (
                      <Button
                        variant="outline"
                        disabled={pendingSessionId !== null || pendingOthers}
                        onClick={() => handleRevokeSession(item.id)}
                      >
                        {pendingSessionId === item.id
                          ? "Encerrando..."
                          : "Encerrar sessão"}
                      </Button>
                    )}
                  </div>

                  <Separator />
                </div>
              ))
            )}

            {otherSessions.length > 0 && (
              <div className="space-y-3">
                <div>
                  <h3 className="font-medium">
                    Encerrar outros dispositivos
                  </h3>

                  <p className="text-sm text-muted-foreground">
                    Todas as outras sessões serão encerradas. Esta sessão
                    permanecerá ativa.
                  </p>
                </div>

                {!confirmOthers ? (
                  <Button
                    variant="destructive"
                    disabled={pendingSessionId !== null || pendingOthers}
                    onClick={() => setConfirmOthers(true)}
                  >
                    Encerrar todas as outras sessões
                  </Button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="destructive"
                      disabled={pendingOthers}
                      onClick={handleRevokeOthers}
                    >
                      {pendingOthers
                        ? "Encerrando sessões..."
                        : "Confirmar encerramento"}
                    </Button>

                    <Button
                      variant="outline"
                      disabled={pendingOthers}
                      onClick={() => setConfirmOthers(false)}
                    >
                      Cancelar
                    </Button>
                  </div>
                )}
              </div>
            )}

            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </CardContent>
        </Card>

        <p className="text-xs text-muted-foreground">
          As informações de navegador e sistema operacional são estimadas a
          partir do User-Agent enviado pelo dispositivo.
        </p>
      </div>
    </main>
  );
}
