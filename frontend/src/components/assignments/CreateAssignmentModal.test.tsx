import { DirectionProvider, MantineProvider } from "@mantine/core";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { CreateAssignmentModal } from "./CreateAssignmentModal";
import { assignmentStrings as strings } from "./strings";

function showForm() {
  const onClose = vi.fn();
  const onPublish = vi.fn();
  render(
    <DirectionProvider initialDirection="rtl">
      <MantineProvider env="test">
        <CreateAssignmentModal onClose={onClose} onPublish={onPublish} />
      </MantineProvider>
    </DirectionProvider>,
  );
  const dialog = within(screen.getByRole("dialog", { name: strings.createTitle }));
  return { dialog, onClose, onPublish, user: userEvent.setup() };
}

it("requires a title and date before calling the demo publish action", async () => {
  const { dialog, onPublish, user } = showForm();
  const title = dialog.getByRole("textbox", { name: strings.titleLabel });
  const date = dialog.getByLabelText(strings.dueDateLabel, { exact: false });
  const publish = dialog.getByRole("button", { name: strings.publish });
  await user.click(publish);
  expect(onPublish).not.toHaveBeenCalled();
  await user.type(title, "Synthetic assignment");
  await user.click(publish);
  expect(onPublish).not.toHaveBeenCalled();
  fireEvent.change(date, { target: { value: "2099-10-12" } });
  await user.click(publish);
  expect(onPublish).toHaveBeenCalledOnce();
});

it("closes the demo without publishing when the draft action is used", async () => {
  const { dialog, onClose, onPublish, user } = showForm();
  await user.click(dialog.getByRole("button", { name: strings.saveDraft }));
  expect(onClose).toHaveBeenCalledOnce();
  expect(onPublish).not.toHaveBeenCalled();
});
