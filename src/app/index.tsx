import { ListHub } from "@/components/list-hub/list-hub";
import { WebWelcome } from "@/components/web/web-welcome";
import { useWideLayout } from "@/lib/wide-layout";

/**
 * Home. On wide web windows the lists are always in the sidebar, so the
 * page itself shows a welcome panel, like WhatsApp Web with no chat open.
 */
export default function Index() {
  return useWideLayout() ? <WebWelcome /> : <ListHub />;
}
