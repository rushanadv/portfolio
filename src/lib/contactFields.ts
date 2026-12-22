export const contactFields = ["name", "email", "message"] as const;
export type ContactField = (typeof contactFields)[number];
export type ContactMessage = Record<ContactField, string>;

export const contactLimits: Record<ContactField, number> = {
  name: 120,
  email: 254,
  message: 4000,
};

export function validateContactField(field: ContactField, value: string) {
  if (!value || value.length > contactLimits[field]) {
    return `Enter ${field === "email" ? "an" : "a"} ${field} between 1 and ${contactLimits[field]} characters.`;
  }
  if (
    field === "email" &&
    !/^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+$/.test(value)
  ) {
    return "Enter a valid email address.";
  }
  return null;
}
