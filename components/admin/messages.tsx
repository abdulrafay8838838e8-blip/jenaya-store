"use client";

import { deleteMessage, deleteSubscriber, markMessage } from "@/lib/actions/admin";
import { day, dayTime } from "@/lib/format";
import { Confirm } from "./controls";
import { useSave, useToast } from "./toast";
import { Empty, PageHead, Panel, Pill } from "./ui";

type Message = { id: string; name: string; email: string; phone: string; message: string; is_read: boolean; created_at: string };

export function Messages({ messages, subscribers }: { messages: Message[]; subscribers: { id: string; email: string; created_at: string }[] }) {
  const { save, saving } = useSave();
  const toast = useToast();
  return (
    <>
      <PageHead title="Messages" note="From the contact form and the newsletter sign-up." />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <Panel title="Contact form" flush>
          {messages.length === 0 ? <Empty title="No messages yet" /> : (
            <ul className={`mt-2 divide-y divide-leaf/10 border-t border-leaf/10 ${saving ? "opacity-60" : ""}`}>
              {messages.map((m) => (
                <li key={m.id} className={`px-5 py-5 sm:px-6 ${m.is_read ? "" : "bg-lavender/35"}`}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2"><p className="font-semibold">{m.name} {!m.is_read && <Pill tone="bg-lavender">New</Pill>}</p><p className="text-sm text-moss">{dayTime(m.created_at)}</p></div>
                  <p className="mt-2 break-words whitespace-pre-line">{m.message}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <a className="btn btn-small btn-main" href={`mailto:${m.email}?subject=${encodeURIComponent("Your message to Jenaya")}`}>Reply to {m.email}</a>
                    {m.phone && <a className="btn btn-small btn-soft" href={`tel:${m.phone}`}>{m.phone}</a>}
                    <button type="button" className="btn btn-small btn-soft" onClick={() => save(() => markMessage(m.id, !m.is_read), m.is_read ? "Marked as unread" : "Marked as read")}>{m.is_read ? "Mark as unread" : "Mark as read"}</button>
                    <Confirm trigger="Delete" title="Delete this message?" body={`The message from ${m.name} will be removed for good.`} action="Delete message" onConfirm={() => save(() => deleteMessage(m.id), "Message deleted")} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Newsletter" note={`${subscribers.length} ${subscribers.length === 1 ? "subscriber" : "subscribers"}`} flush>
          {subscribers.length === 0 ? <Empty title="Nobody yet" /> : (
            <>
              <div className="px-5 py-3 sm:px-6"><button type="button" className="btn btn-small btn-soft" onClick={() => navigator.clipboard.writeText(subscribers.map((s) => s.email).join(", ")).then(() => toast(true, "All addresses copied"), () => toast(false, "Your browser did not allow copying"))}>Copy all addresses</button></div>
              <ul className="max-h-[32rem] divide-y divide-leaf/10 overflow-y-auto border-t border-leaf/10">
                {subscribers.map((s) => <li key={s.id} className="flex items-center justify-between gap-3 px-5 py-2.5 sm:px-6"><span className="min-w-0"><span className="block break-all">{s.email}</span><span className="text-sm text-moss">{day(s.created_at)}</span></span><Confirm trigger="Remove" className="min-h-10 shrink-0 text-[0.95rem] text-berry underline underline-offset-4" title="Remove this address?" body={`${s.email} will no longer be on your list.`} action="Remove address" onConfirm={() => save(() => deleteSubscriber(s.id), "Address removed")} /></li>)}
              </ul>
            </>
          )}
        </Panel>
      </div>
    </>
  );
}
