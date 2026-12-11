import { useState, type FormEvent } from "react";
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
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";

import { getSession } from "#/lib/auth.functions";
import { getAuthClient } from "#/lib/auth.client";

export const Route = createFileRoute("/profile")({
  beforeLoad: async () => {
    const session = await getSession();

    if (!session) {
      throw redirect({ to: "/sign-in" });
    }

    return { session };
  },

  component: ProfilePage,
});

function ProfilePage() {
  const { session } = Route.useRouteContext();

  const [name, setName] = useState(session.user.name);
  const [profilePending, setProfilePending] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");

  const [passwordPending, setPasswordPending] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  async function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setProfileError(null);
    setProfileSuccess(null);

    const normalizedName = name.trim();

    if (normalizedName.length < 2 || normalizedName.length > 80) {
      setProfileError("O nome deve possuir entre 2 e 80 caracteres.");
      return;
    }

    setProfilePending(true);

    try {
      const client = await getAuthClient();

      const result = await client.updateUser({
        name: normalizedName,
      });

      if (result.error) {
        setProfileError(
          result.error.message ?? "Não foi possível atualizar o perfil.",
        );
        return;
      }

      setName(normalizedName);
      setProfileSuccess("Seu nome foi atualizado com sucesso.");
    } catch {
      setProfileError("Não foi possível conectar ao serviço de identidade.");
    } finally {
      setProfilePending(false);
    }
  }

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setPasswordError(null);
    setPasswordSuccess(null);

    if (newPassword.length < 8 || newPassword.length > 128) {
      setPasswordError("A nova senha deve possuir entre 8 e 128 caracteres.");
      return;
    }

    if (newPassword !== confirmation) {
      setPasswordError("A confirmação da nova senha não corresponde.");
      return;
    }

    if (currentPassword === newPassword) {
      setPasswordError("A nova senha deve ser diferente da senha atual.");
      return;
    }

    setPasswordPending(true);

    try {
      const client = await getAuthClient();

      const result = await client.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      });

      if (result.error) {
        setPasswordError(
          result.error.message ?? "Não foi possível alterar a senha.",
        );
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmation("");

      setPasswordSuccess(
        "Senha alterada. As demais sessões foram encerradas.",
      );
    } catch {
      setPasswordError("Não foi possível conectar ao serviço de identidade.");
    } finally {
      setPasswordPending(false);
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

          <div className="mt-4">
            <p className="text-sm font-semibold tracking-widest text-muted-foreground">
              FIELDLINK IDENTITY
            </p>

            <h1 className="mt-2 text-3xl font-bold tracking-tight">
              Perfil e segurança
            </h1>

            <p className="mt-2 text-muted-foreground">
              Gerencie suas informações pessoais e credenciais de acesso.
            </p>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Informações pessoais</CardTitle>
            <CardDescription>
              Atualize as informações básicas da sua identidade.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleProfileSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="name">Nome de exibição</Label>

                <Input
                  id="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  autoComplete="name"
                  minLength={2}
                  maxLength={80}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">E-mail</Label>

                <Input
                  id="email"
                  type="email"
                  value={session.user.email}
                  disabled
                  readOnly
                />

                <p className="text-xs text-muted-foreground">
                  A alteração de e-mail estará disponível quando tivermos
                  verificação de endereço.
                </p>
              </div>

              <div className="space-y-2">
                <Label>Identificador da conta</Label>

                <p className="break-all rounded-md border bg-muted/40 p-3 font-mono text-xs">
                  {session.user.id}
                </p>
              </div>

              {profileError && (
                <p role="alert" className="text-sm text-destructive">
                  {profileError}
                </p>
              )}

              {profileSuccess && (
                <p role="status" className="text-sm text-green-600">
                  {profileSuccess}
                </p>
              )}

              <Button type="submit" disabled={profilePending}>
                {profilePending ? "Salvando..." : "Salvar alterações"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Alterar senha</CardTitle>
            <CardDescription>
              Confirme sua senha atual para cadastrar uma nova credencial.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handlePasswordSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="current-password">Senha atual</Label>

                <Input
                  id="current-password"
                  type="password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  autoComplete="current-password"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="new-password">Nova senha</Label>

                <Input
                  id="new-password"
                  type="password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  required
                />

                <p className="text-xs text-muted-foreground">
                  Utilize entre 8 e 128 caracteres.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password-confirmation">
                  Confirmar nova senha
                </Label>

                <Input
                  id="password-confirmation"
                  type="password"
                  value={confirmation}
                  onChange={(event) => setConfirmation(event.target.value)}
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  required
                />
              </div>

              {passwordError && (
                <p role="alert" className="text-sm text-destructive">
                  {passwordError}
                </p>
              )}

              {passwordSuccess && (
                <p role="status" className="text-sm text-green-600">
                  {passwordSuccess}
                </p>
              )}

              <div className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">
                Por segurança, ao alterar sua senha, todas as outras sessões
                da sua conta serão encerradas. A sessão atual permanecerá
                ativa.
              </div>

              <Button type="submit" disabled={passwordPending}>
                {passwordPending ? "Alterando senha..." : "Alterar senha"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
