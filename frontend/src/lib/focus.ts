/** Focuses the form's first control, in page order, for any of the named fields (an input id or a radio name). */
export function focusFirstField(form: HTMLFormElement | null, fields: string[]) {
  if (!form || fields.length === 0) return;
  const selector = fields.map((field) => `#${field}, [name="${field}"]`).join(", ");
  form.querySelector<HTMLElement>(selector)?.focus();
}
