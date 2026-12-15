import { useEffect, useRef, useState } from "react";

type PlotlyType = typeof import("plotly.js");
type GraphDiv = HTMLElement & {
  on?: (event: string, cb: () => void) => void;
  removeListener?: (event: string, cb: () => void) => void;
};

// Same chunks the plots themselves load, so these resolve from cache.
const loadPlotly = (plotType: string): Promise<PlotlyType> => {
  switch (plotType) {
    case "correlation_heatmap":
      return import(
        /* webpackChunkName: "plotly-bundles__heatmap" */ "../plotly-bundles/heatmap"
      ).then((m) => m.default);
    case "density_1d":
      return import(
        /* webpackChunkName: "plotly-bundles__density" */ "../plotly-bundles/density"
      ).then((m) => m.default);
    default:
      return import(
        /* webpackChunkName: "plotly-bundles__scatter" */ "../plotly-bundles/scatter"
      ).then((m) => m.default);
  }
};

const SETTLE_MS = 600;
const POLL_MS = 500;

// Keeps a PNG of the live plot, refreshed whenever it redraws. The plot is
// unmounted while off screen (to free its WebGL context), and this image
// stands in for it until it comes back.
export default function usePlotSnapshot(
  containerRef: React.RefObject<HTMLElement>,
  plotType: string,
  live: boolean
) {
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const liveRef = useRef(live);
  liveRef.current = live;

  useEffect(() => {
    if (!live) {
      return undefined;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attached: GraphDiv | null = null;

    const capture = async () => {
      const container = containerRef.current;
      const gd = container?.querySelector(".js-plotly-plot") as GraphDiv | null;

      if (!container || !gd || !gd.isConnected) {
        return;
      }

      try {
        const Plotly = await loadPlotly(plotType);
        const { width, height } = gd.getBoundingClientRect();

        if (!width || !height) {
          return;
        }

        const url = await Plotly.toImage(gd as never, {
          format: "png",
          width,
          height,
          scale: Math.min(2, window.devicePixelRatio || 1),
        });

        // Discard a capture that finished after the plot went away.
        if (!cancelled && liveRef.current) {
          setSnapshot(url);
        }
      } catch (e) {
        // A placeholder is a nicety; keep whatever we had.
      }
    };

    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(capture, SETTLE_MS);
    };

    // The graph div appears once Plotly has loaded, so look for it.
    const poll = setInterval(() => {
      const gd = containerRef.current?.querySelector(
        ".js-plotly-plot"
      ) as GraphDiv | null;

      if (gd && gd !== attached) {
        attached = gd;
        gd.on?.("plotly_afterplot", schedule);
        schedule();
      }
    }, POLL_MS);

    return () => {
      cancelled = true;
      clearInterval(poll);
      if (timer) clearTimeout(timer);
      attached?.removeListener?.("plotly_afterplot", schedule);
    };
  }, [live, plotType, containerRef]);

  return snapshot;
}
