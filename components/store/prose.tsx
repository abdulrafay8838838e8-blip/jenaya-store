/**
 * Renders the owner's plain text. A line starting with ## is a heading, lines starting with - are a list,
 * and text in [square brackets] is shown as a gap that still needs the owner's words. No HTML is ever trusted.
 */
function inline(text: string) {
  return text.split(/(\[[^\]]+\])/g).map((part, i) =>
    /^\[.+\]$/.test(part) ? (
      <mark key={i} className="rounded-lg bg-butter px-2 py-0.5 text-leaf [box-decoration-break:clone]">
        {part.slice(1, -1)}
      </mark>
    ) : (
      part
    ),
  );
}

export function Prose({ text }: { text: string }) {
  return text
    .replace(/\r/g, "")
    .split(/\n{2,}/)
    .flatMap((block) => {
      const m = block.match(/^## (.+)\n?([\s\S]*)$/);
      return m ? [`## ${m[1]}`, m[2]] : [block];
    })
    .filter((b) => b.trim())
    .map((block, i) => {
      if (block.startsWith("## ")) return <h2 key={i} className="mt-9 mb-2 text-[1.7rem] first:mt-0">{block.slice(3)}</h2>;
      const lines = block.split("\n");
      if (lines.every((l) => l.startsWith("- ")))
        return (
          <ul key={i} className="mb-4 list-disc space-y-1 pl-5 marker:text-yarn">
            {lines.map((l, j) => (
              <li key={j}>{inline(l.slice(2))}</li>
            ))}
          </ul>
        );
      return <p key={i} className="mb-4 max-w-[68ch] whitespace-pre-line last:mb-0">{inline(block)}</p>;
    });
}
