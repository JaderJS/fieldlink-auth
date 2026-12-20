import {
  createFileRoute,
  Link,
  redirect,
  useNavigate,
} from "@tanstack/react-router";
import { useState } from "react";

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
import { getAuthClient } from "#/lib/auth-client";

export const Route = createFileRoute("/account")({
  beforeLoad: async () => {
    const session = await getSession();

    if (!session) {
      throw redirect({ to: "/sign-in" });
    }

    return { session };
  },
  component: AccountPage,
});

function AccountPage() {
  const { session } = Route.useRouteContext();
  const navigate = useNavigate();

  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSignOut() {
    setPending(true);
    setError(null);

    try {
      const client = await getAuthClient();

      const result = await client.signOut();

      if (result.error) {
        setError(result.error.message ?? "Não foi possível encerrar a sessão.");
        return;
      }

      await navigate({ to: "/sign-in", replace: true });
    } catch {
      setError("Não foi possível conectar ao serviço de autenticação.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="flex min-h-svh items-center justify-center bg-muted/40 p-6">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <div className="mb-2 text-sm font-semibold tracking-widest text-muted-foreground">
            FIELDLINK IDENTITY
          </div>

          <CardTitle className="text-2xl">Sua identidade</CardTitle>

          <CardDescription>
            Você está autenticado no Fieldlink Identity.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Nome</p>
            <p className="font-medium">{session.user.name}</p>
          </div>

          <Separator />

          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">E-mail</p>
            <p className="font-medium">{session.user.email}</p>
          </div>

          <Separator />

          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Identificador</p>
            <p className="break-all font-mono text-sm">{session.user.id}</p>
          </div>

          <Separator />

          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">
              Verificação do e-mail
            </p>
            <p className="font-medium">
              {session.user.emailVerified ? "Verificado" : "Pendente"}
            </p>
          </div>

          <Link
            to="/consents"
            className="flex items-center justify-between rounded-md border p-3 text-sm font-medium transition-colors hover:bg-muted"
          >
            <span>Aplicações autorizadas</span>
            <span aria-hidden="true">→</span>
          </Link>

          <Separator />

          <Link
            to="/oauth-clients"
            className="flex items-center justify-between rounded-md border p-3 text-sm font-medium transition-colors hover:bg-muted"
          >
            <span>Gerenciar chaves oAuth</span>
            <span aria-hidden="true">→</span>
          </Link>

          <Separator />

          <Link
            to="/profile"
            className="flex items-center justify-between rounded-md border p-3 text-sm font-medium transition-colors hover:bg-muted"
          >
            <span>Perfil e segurança</span>
            <span aria-hidden="true">→</span>
          </Link>

          <Separator />

          <Link
            to="/sessions"
            className="flex items-center justify-between rounded-md border p-3 text-sm font-medium transition-colors hover:bg-muted"
          >
            <span>Gerenciar dispositivos e sessões</span>
            <span aria-hidden="true">→</span>
          </Link>

          <Button
            className="w-full"
            variant="outline"
            onClick={handleSignOut}
            disabled={pending}
          >
            {pending ? "Encerrando sessão..." : "Sair da conta"}
          </Button>

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
