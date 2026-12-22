export function Button({ variant = "secondary", ...props }) {
  return <button data-variant={variant} {...props} />;
}
