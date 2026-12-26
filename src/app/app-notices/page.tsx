// Moved: notices, the calendar and the feed are now tabs of the School App screen
import { redirect } from "next/navigation";

export default function Moved() {
  redirect("/school-app?tab=notices");
}
