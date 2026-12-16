import { site } from "@/content/site";
import { LocalTime } from "../ContactBits";

/** Footer for v4 pages other than home. */
export function PageFooter() {
  return (
    <footer className="v4-footer v4-page-footer">
      <span>
        © {new Date().getFullYear()} {site.name}
      </span>
      <LocalTime />
      <a href={`mailto:${site.email}`} data-cursor="Write">
        {site.email}
      </a>
      <a href="#top" data-cursor="Top">
        Back to top ↑
      </a>
    </footer>
  );
}
