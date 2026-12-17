import { permanentRedirect } from "next/navigation";

export default function WorkRedirectPage() {
  permanentRedirect("/projects");
}
