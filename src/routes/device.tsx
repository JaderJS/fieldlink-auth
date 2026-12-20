import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "#/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "#/components/ui/card";
import { Input } from "#/components/ui/input";

import { getSession } from "#/lib/auth.functions";
import { getAuthClient } from "#/lib/auth-client";

export const Route = createFileRoute("/device")({
  validateSearch: (search: Record<string, unknown>) => ({
    user_code:
      typeof search.user_code === "string" ? search.user_code : undefined,
  }),

  loader: () => getSession(),

  component: DevicePage,
});

function normalizeUserCode(value: string) {
  return value.trim().replace(/[\s-]/g, "").toUpperCase();
}

function DevicePage() {
  const session = Route.useLoaderData();
  const { user_code: initialUserCode } = Route.useSearch();

  const navigate = useNavigate();

  const [userCode, setUserCode] = useState(initialUserCode ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const initialVerification = useRef<string | null>(null);

  const verifyCode = useCallback(
    async (rawCode: string) => {
      const code = normalizeUserCode(rawCode);

      if (!code) {
        setError("Informe o código exibido no aplicativo.");
        return;
      }

      if (!session) {
        const destination = `/device?user_code=${encodeURIComponent(code)}`;

        window.location.assign(
          `/sign-in?redirect=${encodeURIComponent(destination)}`,
        );

        return;
      }

      setPending(true);
      setError(null);

      try {
        const client = await getAuthClient();

        const result = await client.device({
          query: {
            user_code: code,
          },
        });

        if (result.error || !result.data) {
          setError(result.error?.error_description ?? "Código inválido ou expirado.");
          return;
        }

        await navigate({
          to: "/device/aprove",
          search: {
            user_code: code,
          },
        });
      } catch {
        setError("Não foi possível validar o código. Tente novamente.");
      } finally {
        setPending(false);
      }
    },
    [session, navigate],
  );

  // Após o login, retoma automaticamente a validação do código.
  useEffect(() => {
    if (!initialUserCode) {
      return;
    }

    const code = normalizeUserCode(initialUserCode);

    if (!code) {
      return;
    }

    if (!session) {
      const destination = `/device?user_code=${encodeURIComponent(code)}`;

      window.location.replace(
        `/sign-in?redirect=${encodeURIComponent(destination)}`,
      );

      return;
    }

    if (initialVerification.current === code) {
      return;
    }

    initialVerification.current = code;
    void verifyCode(code);
  }, [initialUserCode, session, verifyCode]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await verifyCode(userCode);
  }

  return (
    <main className="flex min-h-svh items-center justify-center bg-muted/40 p-6">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-2">
          <div className="text-sm font-semibold tracking-widest text-muted-foreground">
            FIELDLINK IDENTITY
          </div>

          <CardTitle className="text-2xl">Autorizar dispositivo</CardTitle>

          <CardDescription>
            Informe o código apresentado no seu aplicativo LinkPTT.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="user-code" className="text-sm font-medium">
                Código do dispositivo
              </label>

              <Input
                id="user-code"
                value={userCode}
                onChange={(event) => setUserCode(event.target.value)}
                placeholder="ABCD1234"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={12}
                required
                disabled={pending}
              />
            </div>

            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}

            <Button
              type="submit"
              className="w-full"
              disabled={pending || !userCode.trim()}
            >
              {pending ? "Validando..." : "Continuar"}
            </Button>
          </form>

          <p className="mt-6 text-xs text-muted-foreground">
            Só continue se o código estiver sendo exibido neste momento em um
            dispositivo que você está configurando.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
