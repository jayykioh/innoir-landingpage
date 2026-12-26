import { permanentRedirect } from "next/navigation";
import { routes } from "@/lib/site";

/** The editor moved under the book. */
export default function CustomizePage() {
    permanentRedirect(`${routes.service}#studio`);
}
