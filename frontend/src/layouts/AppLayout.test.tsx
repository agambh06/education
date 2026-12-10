import { DirectionProvider, MantineProvider } from "@mantine/core";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { appStrings, navigationStrings } from "../shared/strings/app";
import { AppLayout } from "./AppLayout";

it("opens mobile navigation, selects a destination, closes on Escape, and invokes header actions", async () => {
  const user = userEvent.setup();
  const onPageChange = vi.fn();
  const onThemeToggle = vi.fn();
  const onLogout = vi.fn();
  const account = {
    role: "parent",
    user: { id: "parent", role: "PARENT", email: "parent@example.test", firstName: "Demo", lastName: "Parent" },
  } as const;
  render(
    <DirectionProvider initialDirection="rtl">
      <MantineProvider env="test" withGlobalClasses={false}>
        <AppLayout
          {...account}
          page={navigationStrings.overview}
          darkMode={false}
          onPageChange={onPageChange}
          onThemeToggle={onThemeToggle}
          onLogout={onLogout}
        >
          <div />
        </AppLayout>
      </MantineProvider>
    </DirectionProvider>,
  );
  const menu = screen.getByRole("button", { name: appStrings.openNavigation });
  await user.click(menu);
  expect(menu).toHaveAttribute("aria-expanded", "true");
  const drawer = await screen.findByRole("dialog", { name: appStrings.navigation });
  await user.click(within(drawer).getByRole("button", { name: navigationStrings.calendar }));
  expect(onPageChange).toHaveBeenCalledExactlyOnceWith(navigationStrings.calendar);
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(menu).toHaveAttribute("aria-expanded", "false");

  await user.click(menu);
  await screen.findByRole("dialog");
  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  await user.click(screen.getByRole("button", { name: appStrings.darkMode }));
  await user.click(screen.getByRole("button", { name: appStrings.logout }));
  expect(onThemeToggle).toHaveBeenCalledOnce();
  expect(onLogout).toHaveBeenCalledOnce();
});
