import { createFileRoute, redirect } from "@tanstack/react-router";

import { useAppName } from "@/app-name";
import { MistralParadiseHome } from "@/mistral-paradise-home";
import { useRootScreens } from "@/root-screens";
import type { StarterScreenProps } from "@/root-screens";

const STARTER_PATHS = {
  // i18n-exempt: a path
  file: "apps/web/src/routes/index.tsx",
  // i18n-exempt: a path
  directory: "apps/web/src/routes/",
};

const PlainStarter = ({ appName }: StarterScreenProps) => (
  <MistralParadiseHome appName={appName} />
);

/** The starter page: the contributed screen when there is one (`root-screens.tsx`), else a plain one. */
const Home = () => {
  const appName = useAppName();
  const { screens, texts } = useRootScreens();
  const Screen = screens.Starter ?? PlainStarter;

  return <Screen texts={texts} appName={appName} paths={STARTER_PATHS} />;
};

export const Route = createFileRoute("/")({
  beforeLoad: ({ context }) => {
    const to = context.landingPath();

    if (to !== undefined && to !== "" && to !== "/") {
      // oxlint-disable-next-line typescript/only-throw-error -- TanStack Router's redirect is thrown, by design
      throw redirect({ href: to });
    }
  },
  component: Home,
});
