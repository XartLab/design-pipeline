import { Button, Link } from "./ui";
// <Button variant="primary"> in a comment does not count; neither does color: '#fff'
export function Good() {
  const id = "#main";
  return (
    <section style={{ padding: 16, gap: "8px" }} className="p-4 rounded-lg">
      <Button variant="primary" onClick={() => go({ to: ">" })}>Save</Button>
      <Button variant="secondary">Cancel</Button>
      <Link href={id}>Next</Link>
    </section>
  );
}
