import React, { useState } from "react";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderInApp } from "../test/render";
import { DateField, ReadOnlyField, RecordPanel, RecordPanelProps, SelectField, TextField } from "./RecordPanel";

// What the fields asked to have saved, in order
let saves: string[];
// Set to make the next saves fail
let saveFails: boolean;

const save = async (value: string) => {
  if (saveFails) throw new Error("offline");
  saves.push(value);
};

let onClose: () => void;

function renderPanel(children: React.ReactNode, props: Partial<RecordPanelProps> = {}) {
  return renderInApp(
    <RecordPanel kind="Task" title="Send the proposal" onClose={onClose} {...props}>
      {children}
    </RecordPanel>
  );
}

const nameBox = () => screen.getByRole("textbox", { name: "Name" }) as HTMLInputElement;
// The "Saving…" / "Saved" text in the panel's header (the toast area is a live region too)
const saveState = () => screen.getByRole("dialog").querySelector("[aria-live='polite']")?.textContent;

function type(box: HTMLElement, text: string) {
  fireEvent.change(box, { target: { value: text } });
}

/** Type in a box and leave it */
function typeAndLeave(box: HTMLElement, text: string) {
  type(box, text);
  fireEvent.blur(box);
}

function choose(field: string, option: string) {
  fireEvent.click(screen.getByRole("combobox", { name: field }));
  fireEvent.click(screen.getByRole("option", { name: option }));
}

/** A promise the test settles by hand */
function deferred() {
  let resolve!: () => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  saves = [];
  saveFails = false;
  onClose = vi.fn();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("the side panel", () => {
  it("is named for the kind of record and the record", () => {
    renderPanel(<span>fields</span>);
    expect(screen.getByRole("dialog", { name: "Task: Send the proposal" })).toBeInTheDocument();
  });

  it("is named for the kind alone until the record's name is known", () => {
    renderPanel(<span>fields</span>, { title: "" });
    expect(screen.getByRole("dialog", { name: "Task" })).toBeInTheDocument();
  });

  it("says it is opening, and shows no fields or actions, while the record loads", () => {
    renderPanel(<span>fields</span>, { loading: true, actions: <button>Deactivate</button> });

    expect(screen.getByText("Opening task…")).toBeInTheDocument();
    expect(screen.queryByText("fields")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Deactivate" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
  });

  it("says the record couldn't be opened, and shows no fields or actions, when there is no record", () => {
    renderPanel(<span>fields</span>, { missing: true, actions: <button>Deactivate</button> });

    expect(screen.getByText("This task couldn't be opened")).toBeInTheDocument();
    expect(screen.queryByText("fields")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Deactivate" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
  });

  it("shows its fields and actions once the record is there", () => {
    renderPanel(<span>fields</span>, { actions: <button>Deactivate</button> });

    expect(screen.getByText("fields")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Deactivate" })).toBeInTheDocument();
    expect(screen.queryByText("Opening task…")).not.toBeInTheDocument();
  });

  it("closes from the Close button", () => {
    renderPanel(<span>fields</span>);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes on Escape", () => {
    renderPanel(<TextField label="Name" value="Send the proposal" onSave={save} />);
    fireEvent.keyDown(nameBox(), { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("has no Back button when it wasn't opened from another record", () => {
    renderPanel(<span>fields</span>);
    expect(screen.queryByRole("button", { name: "Back" })).not.toBeInTheDocument();
  });

  it("goes back, without closing, from the Back button", () => {
    const onBack = vi.fn();
    renderPanel(<span>fields</span>, { onBack });

    fireEvent.click(screen.getByRole("button", { name: "Back" }));

    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("says nothing about saving until something has been saved", () => {
    renderPanel(<TextField label="Name" value="Send the proposal" onSave={save} />);
    expect(saveState()).toBe("");
  });
});

describe("a text field in the panel", () => {
  it("saves what was typed when the field is left, without the spaces around it, and the panel says Saved", async () => {
    renderPanel(<TextField label="Name" value="Send the proposal" onSave={save} />);

    typeAndLeave(nameBox(), "  Send the signed proposal ");

    await waitFor(() => expect(saves).toEqual(["Send the signed proposal"]));
    expect(nameBox()).toHaveValue("Send the signed proposal");
    await waitFor(() => expect(saveState()).toBe("Saved"));
  });

  it("saves on Enter", async () => {
    renderPanel(<TextField label="Name" value="Send the proposal" onSave={save} />);

    nameBox().focus();
    type(nameBox(), "Send the signed proposal");
    fireEvent.keyDown(nameBox(), { key: "Enter" });

    await waitFor(() => expect(saves).toEqual(["Send the signed proposal"]));
  });

  it("saves nothing when the field is left as it was", async () => {
    renderPanel(<TextField label="Name" value="Send the proposal" onSave={save} />);

    fireEvent.blur(nameBox());
    typeAndLeave(nameBox(), "  Send the proposal  ");

    expect(nameBox()).toHaveValue("Send the proposal");
    await act(async () => {});
    expect(saves).toEqual([]);
    expect(saveState()).toBe("");
  });

  it("won't be emptied when it is required: says so, puts the old text back and saves nothing", async () => {
    renderPanel(<TextField label="Name" value="Send the proposal" required onSave={save} />);

    typeAndLeave(nameBox(), "   ");

    expect(screen.getByText("Name can't be empty")).toBeInTheDocument();
    expect(nameBox()).toHaveValue("Send the proposal");
    await act(async () => {});
    expect(saves).toEqual([]);
  });

  it("stops saying it can't be empty once a real name is saved", async () => {
    renderPanel(<TextField label="Name" value="Send the proposal" required onSave={save} />);
    typeAndLeave(nameBox(), "");
    expect(screen.getByText("Name can't be empty")).toBeInTheDocument();

    typeAndLeave(nameBox(), "Send the signed proposal");

    await waitFor(() => expect(saves).toEqual(["Send the signed proposal"]));
    expect(screen.queryByText("Name can't be empty")).not.toBeInTheDocument();
  });

  it("can be emptied when it isn't required", async () => {
    renderPanel(<TextField label="Job title" value="Operations lead" onSave={save} />);

    typeAndLeave(screen.getByRole("textbox", { name: "Job title" }), "");

    await waitFor(() => expect(saves).toEqual([""]));
  });

  it("puts back what was there on Escape, saves nothing, and leaves the panel open", async () => {
    renderPanel(<TextField label="Name" value="Send the proposal" onSave={save} />);

    type(nameBox(), "Send the wrong thing");
    fireEvent.keyDown(nameBox(), { key: "Escape" });

    expect(nameBox()).toHaveValue("Send the proposal");
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.blur(nameBox());
    await act(async () => {});
    expect(saves).toEqual([]);
  });

  it("takes the can't-be-empty message away on Escape", () => {
    renderPanel(<TextField label="Name" value="Send the proposal" required onSave={save} />);
    typeAndLeave(nameBox(), "");
    expect(screen.getByText("Name can't be empty")).toBeInTheDocument();

    type(nameBox(), "Send");
    fireEvent.keyDown(nameBox(), { key: "Escape" });

    expect(screen.queryByText("Name can't be empty")).not.toBeInTheDocument();
  });

  it("puts the old text back and says so when the save fails, and the panel doesn't say Saved", async () => {
    saveFails = true;
    renderPanel(<TextField label="Name" value="Send the proposal" onSave={save} />);

    typeAndLeave(nameBox(), "Send the signed proposal");

    expect(await screen.findByText("Couldn't save name")).toBeInTheDocument();
    expect(nameBox()).toHaveValue("Send the proposal");
    expect(saveState()).toBe("");
  });

  it("can be saved again after a save that failed", async () => {
    saveFails = true;
    renderPanel(<TextField label="Name" value="Send the proposal" onSave={save} />);
    typeAndLeave(nameBox(), "Send the signed proposal");
    await screen.findByText("Couldn't save name");

    saveFails = false;
    typeAndLeave(nameBox(), "Send the signed proposal");

    await waitFor(() => expect(saves).toEqual(["Send the signed proposal"]));
  });

  it("says Saving… while a save is on its way, then Saved", async () => {
    const pending = deferred();
    renderPanel(<TextField label="Name" value="Send the proposal" onSave={() => pending.promise} />);

    typeAndLeave(nameBox(), "Send the signed proposal");
    await waitFor(() => expect(saveState()).toBe("Saving…"));

    await act(async () => pending.resolve());
    expect(saveState()).toBe("Saved");
  });

  it("keeps saying Saving… until every save is back", async () => {
    const first = deferred();
    const second = deferred();
    renderPanel(
      <>
        <TextField label="Name" value="Send the proposal" onSave={() => first.promise} />
        <TextField label="Job title" value="Operations lead" onSave={() => second.promise} />
      </>
    );

    typeAndLeave(nameBox(), "Send the signed proposal");
    typeAndLeave(screen.getByRole("textbox", { name: "Job title" }), "Director");
    await waitFor(() => expect(saveState()).toBe("Saving…"));

    await act(async () => first.resolve());
    expect(saveState()).toBe("Saving…");

    await act(async () => second.resolve());
    expect(saveState()).toBe("Saved");
  });

  it("shows the new text when the record changes underneath it, and treats that as what is saved", async () => {
    const Reloading: React.FC = () => {
      const [name, setName] = useState("Send the proposal");
      return (
        <>
          <button onClick={() => setName("Renamed somewhere else")}>reload</button>
          <TextField label="Name" value={name} onSave={save} />
        </>
      );
    };
    renderPanel(<Reloading />);

    fireEvent.click(screen.getByRole("button", { name: "reload" }));
    expect(nameBox()).toHaveValue("Renamed somewhere else");

    // Typing the old name is now a change
    typeAndLeave(nameBox(), "Send the proposal");
    await waitFor(() => expect(saves).toEqual(["Send the proposal"]));
  });

  it("shows an empty box, with nothing of its room used, for a column Dataverse sent as null", () => {
    renderPanel(<TextField label="Summary" value={null as unknown as string} multiline maxLength={5000} onSave={save} />);
    expect(screen.getByRole("textbox", { name: "Summary" })).toHaveValue("");
    expect(screen.getByText("0 of 5000 characters")).toBeInTheDocument();
  });

  it("can't be typed in when it is read-only", () => {
    renderPanel(<TextField label="Name" value="Send the proposal" readOnly onSave={save} />);
    expect(nameBox()).toHaveAttribute("readonly");
  });

  it("is marked as required when it is", () => {
    renderPanel(
      <>
        <TextField label="Name" value="Send the proposal" required onSave={save} />
        <TextField label="Job title" value="" onSave={save} />
      </>
    );
    expect(nameBox()).toBeRequired();
    expect(screen.getByRole("textbox", { name: "Job title" })).not.toBeRequired();
  });
});

describe("a long text field in the panel", () => {
  const description = () => screen.getByRole("textbox", { name: "Description" });

  it("keeps spaces and line breaks as they were typed", async () => {
    renderPanel(<TextField label="Description" value="" multiline onSave={save} />);

    typeAndLeave(description(), "  Costs first,\nthen the timeline  ");

    await waitFor(() => expect(saves).toEqual(["  Costs first,\nthen the timeline  "]));
  });

  it("doesn't save on Enter, which starts a new line", async () => {
    renderPanel(<TextField label="Description" value="" multiline onSave={save} />);

    description().focus();
    type(description(), "Costs first");
    fireEvent.keyDown(description(), { key: "Enter" });

    await act(async () => {});
    expect(saves).toEqual([]);
    expect(description()).toHaveFocus();
  });

  it("says how much of its room is used, as it is typed", () => {
    renderPanel(<TextField label="Summary" value="Agreed" multiline maxLength={5000} onSave={save} />);
    expect(screen.getByText("6 of 5000 characters")).toBeInTheDocument();

    type(screen.getByRole("textbox", { name: "Summary" }), "Agreed the plan");
    expect(screen.getByText("15 of 5000 characters")).toBeInTheDocument();
  });

  it("doesn't count characters when it is read-only, or when it has no limit", () => {
    renderPanel(
      <>
        <TextField label="Summary" value="Agreed" multiline maxLength={5000} readOnly onSave={save} />
        <TextField label="Description" value="Agreed" multiline onSave={save} />
      </>
    );
    expect(screen.queryByText(/of 5000 characters/)).not.toBeInTheDocument();
    expect(screen.queryByText(/characters/)).not.toBeInTheDocument();
  });

  it("takes no more than its limit", () => {
    renderPanel(<TextField label="Summary" value="" multiline maxLength={5000} onSave={save} />);
    expect(screen.getByRole("textbox", { name: "Summary" })).toHaveAttribute("maxlength", "5000");
  });
});

describe("a date field in the panel", () => {
  it("is a date box, and saves the day that is picked", async () => {
    renderPanel(<DateField label="Date" value="2027-03-09" onSave={save} />);
    const box = screen.getByLabelText("Date");
    expect(box).toHaveAttribute("type", "date");
    expect(box).toHaveValue("2027-03-09");

    typeAndLeave(box, "2027-04-01");

    await waitFor(() => expect(saves).toEqual(["2027-04-01"]));
  });

  it("won't be cleared when it is required", async () => {
    renderPanel(<DateField label="Date" value="2027-03-09" required onSave={save} />);

    typeAndLeave(screen.getByLabelText(/^Date/), "");

    expect(screen.getByText("Date can't be empty")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Date/)).toHaveValue("2027-03-09");
    await act(async () => {});
    expect(saves).toEqual([]);
  });
});

describe("a choice field in the panel", () => {
  const options = [
    { value: "low", label: "Low" },
    { value: "high", label: "High" },
    { value: "top", label: "Top priority" },
  ];
  const priority = () => screen.getByRole("combobox", { name: "Priority" });

  it("shows the name of what is chosen", () => {
    renderPanel(<SelectField label="Priority" value="high" options={options} onSave={save} />);
    expect(priority()).toHaveTextContent("High");
  });

  it("shows its placeholder when nothing is chosen", () => {
    renderPanel(<SelectField label="Priority" value="" options={options} placeholder="Not set" onSave={save} />);
    expect(priority()).toHaveTextContent("Not set");
  });

  it("saves as soon as an option is picked, shows it, and the panel says Saved", async () => {
    renderPanel(<SelectField label="Priority" value="high" options={options} onSave={save} />);

    choose("Priority", "Top priority");

    await waitFor(() => expect(saves).toEqual(["top"]));
    expect(priority()).toHaveTextContent("Top priority");
    await waitFor(() => expect(saveState()).toBe("Saved"));
  });

  it("saves nothing when the option already chosen is picked again", async () => {
    renderPanel(<SelectField label="Priority" value="high" options={options} onSave={save} />);

    choose("Priority", "High");

    await act(async () => {});
    expect(saves).toEqual([]);
  });

  it("has no None choice unless it can be cleared", () => {
    renderPanel(<SelectField label="Priority" value="high" options={options} onSave={save} />);

    fireEvent.click(priority());

    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Low", "High", "Top priority"]);
  });

  it("saves an empty value for None, and then shows its placeholder", async () => {
    renderPanel(<SelectField label="Account" value="high" options={options} clearable onSave={save} />);

    choose("Account", "None");

    await waitFor(() => expect(saves).toEqual([""]));
    expect(screen.getByRole("combobox", { name: "Account" })).toHaveTextContent("None");
    expect(screen.getByRole("combobox", { name: "Account" })).not.toHaveTextContent("High");
  });

  it("puts the old choice back and says so when the save fails", async () => {
    saveFails = true;
    renderPanel(<SelectField label="Priority" value="high" options={options} onSave={save} />);

    choose("Priority", "Top priority");

    expect(await screen.findByText("Couldn't save priority")).toBeInTheDocument();
    expect(priority()).toHaveTextContent("High");
  });

  it("shows the record's own name for a choice that is no longer in the list", () => {
    renderPanel(
      <SelectField label="Account" value="acc-closed" options={options} fallbackLabel="Closed account" clearable onSave={save} />
    );
    expect(screen.getByRole("combobox", { name: "Account" })).toHaveTextContent("Closed account");
  });

  it("stops showing that name once something else is chosen", async () => {
    renderPanel(
      <SelectField label="Account" value="acc-closed" options={options} fallbackLabel="Closed account" clearable onSave={save} />
    );

    choose("Account", "None");

    await waitFor(() => expect(saves).toEqual([""]));
    expect(screen.getByRole("combobox", { name: "Account" })).not.toHaveTextContent("Closed account");
  });

  it("shows the new choice when the record changes underneath it", () => {
    const Reloading: React.FC = () => {
      const [value, setValue] = useState("high");
      return (
        <>
          <button onClick={() => setValue("low")}>reload</button>
          <SelectField label="Priority" value={value} options={options} onSave={save} />
        </>
      );
    };
    renderPanel(<Reloading />);

    fireEvent.click(screen.getByRole("button", { name: "reload" }));

    expect(priority()).toHaveTextContent("Low");
  });

  it("can't be opened when it is read-only", () => {
    renderPanel(<SelectField label="Priority" value="high" options={options} readOnly onSave={save} />);
    expect(priority()).toBeDisabled();
  });
});

describe("a value that can't be changed", () => {
  it("is shown under its label", () => {
    renderPanel(<ReadOnlyField label="Created">2/1/2027</ReadOnlyField>);
    expect(screen.getByText("Created")).toBeInTheDocument();
    expect(screen.getByText("2/1/2027")).toBeInTheDocument();
  });
});
