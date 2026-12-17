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
