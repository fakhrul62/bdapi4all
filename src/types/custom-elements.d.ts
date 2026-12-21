import type { DetailedHTMLProps, HTMLAttributes } from "react";

type WidgetProps = DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & Record<string, string | undefined>;

/** The embeddable widgets in public/widgets/bdapi4all-widgets.js. */
declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "bd-address-picker": WidgetProps;
      "bd-prayer-times": WidgetProps;
      "bd-holidays": WidgetProps;
      "bd-bangla-date": WidgetProps;
    }
  }
}
