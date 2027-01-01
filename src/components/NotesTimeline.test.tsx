import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/dataverseService", async (importOriginal) => {
  const real = await importOriginal<typeof import("../services/dataverseService")>();
  return {
    ...real,
    getAnnotations: vi.fn(),
    createEntityAnnotation: vi.fn(),
    deleteAnnotation: vi.fn(),
    getAnnotationWithBody: vi.fn(),
  };
});

import * as service from "../services/dataverseService";
import { renderInApp } from "../test/render";
import { Annotation } from "../types";
import { NotesTimeline } from "./NotesTimeline";

// The "couldn't be refreshed" message is a Fluent MessageBar, which needs a ResizeObserver. jsdom has none.
class NoResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
(document.defaultView as unknown as { ResizeObserver: unknown }).ResizeObserver = NoResizeObserver;

// Midday UTC is the same calendar day in every time zone the tests are likely to run in
const called: Annotation = { annotationid: "note-1", notetext: "Called Maria about the costs", createdon: "2027-02-03T12:00:00Z" };
const withFile: Annotation = {
  annotationid: "note-2",
  notetext: "The figures",
  createdon: "2027-02-10T12:00:00Z",
  isdocument: true,
  filename: "costs.txt",
  mimetype: "text/plain",
};

let notes: Annotation[];

function renderNotes({ readOnly = false } = {}) {
  return renderInApp(
    <NotesTimeline
      entityId="task-1"
      odataBindKey="objectid_tdvsp_actionitem@odata.bind"
      entitySetPath="/tdvsp_actionitems"
      readOnly={readOnly}
    />
  );
}

const noteBox = () => screen.getByPlaceholderText("Add a note...");
const addButton = () => screen.getByRole("button", { name: "Add Note" });
const sent = () => vi.mocked(service.createEntityAnnotation).mock.calls.map((call) => call[0]);

function chooseFile(file: File) {
  fireEvent.change(document.querySelector("input[type='file']") as HTMLInputElement, { target: { files: [file] } });
}

function readText(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsText(blob);
  });
}

beforeEach(() => {
  notes = [called, withFile];
  vi.mocked(service.getAnnotations)
    .mockReset()
    .mockImplementation(async () => notes);
  vi.mocked(service.createEntityAnnotation).mockReset().mockResolvedValue({ annotationid: "note-new", notetext: "" });
  vi.mocked(service.deleteAnnotation).mockReset().mockResolvedValue(undefined);
  vi.mocked(service.getAnnotationWithBody).mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the notes on a record", () => {
  it("shows the record's notes, each with the day it was written", async () => {
    renderNotes();

    expect(await screen.findByText("Called Maria about the costs")).toBeInTheDocument();
    expect(screen.getByText("2/3/2027")).toBeInTheDocument();
    expect(screen.getByText("The figures")).toBeInTheDocument();
    expect(screen.getByText("2/10/2027")).toBeInTheDocument();
    expect(service.getAnnotations).toHaveBeenCalledWith("task-1");
  });

  it("says there are no notes yet when there are none", async () => {
    notes = [];
    renderNotes();
    expect(await screen.findByText("No notes yet")).toBeInTheDocument();
  });

  it("says the notes couldn't be loaded, not that there are none, and loads them on Try again", async () => {
    vi.mocked(service.getAnnotations).mockRejectedValueOnce(new Error("offline"));
    renderNotes();

    expect(await screen.findByText("The notes couldn't be loaded")).toBeInTheDocument();
    expect(screen.queryByText("No notes yet")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Called Maria about the costs")).toBeInTheDocument();
    expect(screen.queryByText("The notes couldn't be loaded")).not.toBeInTheDocument();
  });

  it("keeps the notes it has, and says they couldn't be refreshed, when loading them again fails", async () => {
    renderNotes();
    await screen.findByText("The figures");

    // The delete works, but the list can't be read again afterwards
    vi.mocked(service.getAnnotations).mockRejectedValueOnce(new Error("offline"));
    fireEvent.click(screen.getAllByRole("button", { name: "Delete note" })[0]);

    expect(await screen.findByText("The notes couldn't be refreshed. You're seeing what was loaded earlier.")).toBeInTheDocument();
    expect(screen.getByText("Called Maria about the costs")).toBeInTheDocument();
    expect(screen.getByText("The figures")).toBeInTheDocument();

    notes = [withFile];
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    await waitFor(() => expect(screen.queryByText("Called Maria about the costs")).not.toBeInTheDocument());
    expect(screen.getByText("The figures")).toBeInTheDocument();
    expect(screen.queryByText(/couldn't be refreshed/)).not.toBeInTheDocument();
  });

  it("shows a note's formatting, but nothing in it that could run", async () => {
    notes = [
      {
        annotationid: "note-3",
        notetext: '<p>Call <b>Maria</b> back</p><img src="x" onerror="alert(1)"><script>alert(1)</script>',
      },
    ];
    const { baseElement } = renderNotes();

    const bold = await screen.findByText("Maria");
    expect(bold.tagName).toBe("B");
    expect(baseElement.querySelector("img")).toBeNull();
    expect(baseElement.querySelector("script")).toBeNull();
    expect(baseElement.innerHTML).not.toContain("onerror");
  });

  it("names a note's file only when it has one", async () => {
    renderNotes();
    await screen.findByText("The figures");

    expect(screen.getAllByText("costs.txt")).toHaveLength(1);
  });
});

describe("adding a note", () => {
  it("keeps Add Note off until there is something to add", async () => {
    renderNotes();
    await screen.findByText("The figures");
    expect(addButton()).toBeDisabled();

    fireEvent.change(noteBox(), { target: { value: "   " } });
    expect(addButton()).toBeDisabled();

    fireEvent.change(noteBox(), { target: { value: "Sent the figures" } });
    expect(addButton()).toBeEnabled();
  });

  it("adds the note to this record and nothing else, empties the box and shows the notes again", async () => {
    renderNotes();
    await screen.findByText("The figures");

    fireEvent.change(noteBox(), { target: { value: "Sent the figures" } });
    notes = [called, withFile, { annotationid: "note-new", notetext: "Sent the figures" }];
    fireEvent.click(addButton());

    expect(await screen.findByText("Sent the figures")).toBeInTheDocument();
    expect(sent()).toStrictEqual([
      { notetext: "Sent the figures", "objectid_tdvsp_actionitem@odata.bind": "/tdvsp_actionitems(task-1)" },
    ]);
    expect(noteBox()).toHaveValue("");
    expect(service.getAnnotations).toHaveBeenCalledTimes(2);
  });

  it("shows the name of a chosen file, and sends the file with the note", async () => {
    renderNotes();
    await screen.findByText("The figures");

    chooseFile(new File(["hello"], "plan.txt", { type: "text/plain" }));
    expect(screen.getByText("plan.txt")).toBeInTheDocument();
    fireEvent.change(noteBox(), { target: { value: "The plan" } });
    fireEvent.click(addButton());

    await waitFor(() =>
      expect(sent()).toStrictEqual([
        {
          notetext: "The plan",
          "objectid_tdvsp_actionitem@odata.bind": "/tdvsp_actionitems(task-1)",
          // "hello" in base64, without the "data:text/plain;base64," in front
          documentbody: "aGVsbG8=",
          filename: "plan.txt",
          mimetype: "text/plain",
          isdocument: true,
        },
      ])
    );
  });

  it("sends a file on its own as a note that says (Attachment), and calls an unknown kind of file a plain download", async () => {
    renderNotes();
    await screen.findByText("The figures");

    chooseFile(new File(["hello"], "plan.dat"));
    expect(addButton()).toBeEnabled();
    fireEvent.click(addButton());

    await waitFor(() => expect(sent()).toHaveLength(1));
    expect(sent()[0]).toMatchObject({
      notetext: "(Attachment)",
      filename: "plan.dat",
      mimetype: "application/octet-stream",
      isdocument: true,
    });
  });

  it("forgets the chosen file once the note is added", async () => {
    renderNotes();
    await screen.findByText("The figures");

    chooseFile(new File(["hello"], "plan.txt", { type: "text/plain" }));
    fireEvent.click(addButton());

    await waitFor(() => expect(screen.queryByText("plan.txt")).not.toBeInTheDocument());
    expect(addButton()).toBeDisabled();
  });

  it("lets a chosen file be taken off before the note is added", async () => {
    renderNotes();
    await screen.findByText("The figures");
    chooseFile(new File(["hello"], "plan.txt", { type: "text/plain" }));

    fireEvent.click(screen.getByRole("button", { name: "Remove plan.txt" }));

    expect(screen.queryByText("plan.txt")).not.toBeInTheDocument();
    expect(addButton()).toBeDisabled();
  });

  it("says so when the note can't be added, and keeps what was typed", async () => {
    vi.mocked(service.createEntityAnnotation).mockRejectedValue(new Error("offline"));
    renderNotes();
    await screen.findByText("The figures");

    fireEvent.change(noteBox(), { target: { value: "Sent the figures" } });
    fireEvent.click(addButton());

    expect(await screen.findByText("Failed to add note")).toBeInTheDocument();
    expect(noteBox()).toHaveValue("Sent the figures");
    expect(addButton()).toBeEnabled();
  });
});

describe("deleting a note", () => {
  it("deletes that note and shows the notes again", async () => {
    renderNotes();
    await screen.findByText("The figures");

    notes = [called];
    fireEvent.click(screen.getAllByRole("button", { name: "Delete note" })[1]);

    await waitFor(() => expect(screen.queryByText("The figures")).not.toBeInTheDocument());
    expect(service.deleteAnnotation).toHaveBeenCalledTimes(1);
    expect(service.deleteAnnotation).toHaveBeenCalledWith("note-2");
    expect(screen.getByText("Called Maria about the costs")).toBeInTheDocument();
  });

  it("says so when the note can't be deleted, and keeps it", async () => {
    vi.mocked(service.deleteAnnotation).mockRejectedValue(new Error("offline"));
    renderNotes();
    await screen.findByText("The figures");

    fireEvent.click(screen.getAllByRole("button", { name: "Delete note" })[0]);

    expect(await screen.findByText("Failed to delete note")).toBeInTheDocument();
    expect(screen.getByText("Called Maria about the costs")).toBeInTheDocument();
  });
});

describe("a note's file", () => {
  it("is downloaded under its own name, with its own contents, when the name is clicked", async () => {
    vi.mocked(service.getAnnotationWithBody).mockResolvedValue({ ...withFile, documentbody: "aGVsbG8=" });
    // jsdom can neither make a link to a file in memory nor follow one: catch both
    const made: Blob[] = [];
    URL.createObjectURL = (blob: Blob) => {
      made.push(blob);
      return "blob:costs";
    };
    URL.revokeObjectURL = () => {};
    const downloads: { name: string; from: string }[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      downloads.push({ name: this.download, from: this.href });
    });
    renderNotes();

    fireEvent.click(await screen.findByText("costs.txt"));

    await waitFor(() => expect(downloads).toEqual([{ name: "costs.txt", from: "blob:costs" }]));
    expect(service.getAnnotationWithBody).toHaveBeenCalledWith("note-2");
    expect(made).toHaveLength(1);
    expect(made[0].type).toBe("text/plain");
    expect(await readText(made[0])).toBe("hello");
  });

  it("says so when the file can't be downloaded", async () => {
    vi.mocked(service.getAnnotationWithBody).mockRejectedValue(new Error("offline"));
    renderNotes();

    fireEvent.click(await screen.findByText("costs.txt"));

    expect(await screen.findByText("Couldn't download the file")).toBeInTheDocument();
  });

  it("says the file has no content when it comes back empty, and downloads nothing", async () => {
    vi.mocked(service.getAnnotationWithBody).mockResolvedValue({ ...withFile });
    const followed = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    renderNotes();

    fireEvent.click(await screen.findByText("costs.txt"));

    expect(await screen.findByText("Couldn't download the file")).toBeInTheDocument();
    expect(screen.getByText("The file has no content.")).toBeInTheDocument();
    expect(followed).not.toHaveBeenCalled();
  });
});

describe("the notes of a deactivated record", () => {
  it("shows the notes and their files, with nothing to add or delete a note with", async () => {
    renderNotes({ readOnly: true });

    expect(await screen.findByText("Called Maria about the costs")).toBeInTheDocument();
    expect(screen.getByText("costs.txt")).toBeInTheDocument();
    expect(screen.queryByPlaceholderText("Add a note...")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add Note" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Attach" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete note" })).not.toBeInTheDocument();
  });

  it("still downloads a note's file", async () => {
    vi.mocked(service.getAnnotationWithBody).mockResolvedValue({ ...withFile, documentbody: "aGVsbG8=" });
    URL.createObjectURL = () => "blob:costs";
    URL.revokeObjectURL = () => {};
    const downloads: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      downloads.push(this.download);
    });
    renderNotes({ readOnly: true });

    fireEvent.click(await screen.findByText("costs.txt"));

    await waitFor(() => expect(downloads).toEqual(["costs.txt"]));
  });
});
