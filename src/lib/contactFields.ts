export const contactFields = ["name", "email", "message"] as const;
export type ContactField = (typeof contactFields)[number];
export type ContactMessage = Record<ContactField, string>;

/** People never see this field. Programs that fill in every field do. */
export const trapField = "leave-empty";

export const contactLimits: Record<ContactField, number> = {
  name: 120,
  email: 254,
  message: 4000,
};

export function validateContactField(field: ContactField, value: string) {
  if (!value) return `Please add your ${field}.`;
  if (value.length > contactLimits[field])
    return `Please keep your ${field} under ${contactLimits[field]} characters.`;
  if (
    field === "email" &&
    !/^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+$/.test(value)
  ) {
    return "That email address does not look complete.";
  }
  return null;
}
