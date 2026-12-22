import { Button, Btn } from "./ui";
export function Bad() {
  return (
    <section style={{ padding: 13, color: "#fff", borderRadius: "6px" }} className="p-[13px] bg-[#123456] rounded-[5px] text-[15px]">
      <Button variant="primary">Save</Button>
      <Btn variant="primary">Publish</Btn>
      <button type="button">Raw</button>
    </section>
  );
}
export function Exclusive({ waiting }) {
  return waiting ? (
    <Button variant="primary">Approve</Button>
  ) : (
    // design-lint-disable-next-line lint.component-limit -- approve and retry never render together
    <Button variant="primary">Retry</Button>
  );
}
export function NoReason() {
  // design-lint-disable-next-line lint.raw-color
  const c = "#abcdef";
  const tone = (h) => `hsl(${h}, 50%, 50%)`;
  return c + tone(1);
}
