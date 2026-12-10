import {
  Alert,
  Button,
  Container,
  Group,
  Paper,
  PasswordInput,
  Radio,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { useMutation } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { ApiError } from "../../services/apiClient";
import { type AuthUser, authService } from "../../services/authService";
import { authStrings } from "./strings";

interface Props {
  onAuthenticated: (user: AuthUser) => void;
  onTryDemo: () => void;
}

export function AuthPage({ onAuthenticated, onTryDemo }: Props) {
  const [registering, setRegistering] = useState(false);
  const auth = useMutation({
    mutationFn: (data: FormData) => {
      const email = String(data.get("email") ?? "");
      const password = String(data.get("password") ?? "");
      return registering
        ? authService.register({
            email,
            password,
            role: data.get("role") === "PARENT" ? "PARENT" : "STUDENT",
            firstName: String(data.get("firstName") ?? ""),
            lastName: String(data.get("lastName") ?? ""),
          })
        : authService.login(email, password);
    },
    onSuccess: ({ user }) => onAuthenticated(user),
    retry: false,
    gcTime: 0,
  });
  const status = auth.error instanceof ApiError ? auth.error.status : null;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!auth.isPending) auth.mutate(new FormData(event.currentTarget));
  }

  return (
    <Container size={440} my={{ base: "md", sm: "8vh" }}>
      <Paper withBorder shadow="md" p="xl" radius="md">
        <form onSubmit={submit}>
          <Stack>
            <Title order={2}>{authStrings.title}</Title>
            <Text c="dimmed" size="sm">
              {authStrings.subtitle}
            </Text>
            {auth.isError && (
              <Alert color="red" role="alert">
                {status === 409
                  ? authStrings.conflict
                  : status === 401
                    ? authStrings.wrongCredentials
                    : authStrings.genericError}
              </Alert>
            )}
            {registering && (
              <>
                <Radio.Group label={authStrings.accountType} name="role" defaultValue="STUDENT" required>
                  <Group mt="xs">
                    <Radio value="STUDENT" label={authStrings.student} />
                    <Radio value="PARENT" label={authStrings.parent} />
                  </Group>
                </Radio.Group>
                <TextInput name="firstName" label={authStrings.firstName} required maxLength={80} />
                <TextInput name="lastName" label={authStrings.lastName} required maxLength={80} />
              </>
            )}
            <TextInput
              name="email"
              type="email"
              label={authStrings.email}
              required
              maxLength={254}
              autoComplete="email"
            />
            <PasswordInput
              name="password"
              label={authStrings.password}
              required
              minLength={8}
              maxLength={128}
              autoComplete={registering ? "new-password" : "current-password"}
            />
            <Button type="submit" loading={auth.isPending}>
              {registering ? authStrings.register : authStrings.login}
            </Button>
            <Text size="sm" ta="center">
              {registering ? authStrings.hasAccount : authStrings.noAccount}{" "}
              <Button
                variant="subtle"
                disabled={auth.isPending}
                type="button"
                size="compact-sm"
                onClick={() => {
                  setRegistering(!registering);
                  auth.reset();
                }}
              >
                {registering ? authStrings.switchToLogin : authStrings.switchToRegister}
              </Button>
            </Text>
            <Button type="button" variant="light" onClick={onTryDemo} disabled={auth.isPending}>
              {authStrings.tryDemo}
            </Button>
          </Stack>
        </form>
      </Paper>
    </Container>
  );
}
