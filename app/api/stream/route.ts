export const runtime = "edge";

function randomBetween(min: number, max: number) {
  return Math.random() * (max - min) + min;
}

type LightningEvent = {
  id: string;
  lat: number;
  lon: number;
  intensity: number;
  timestamp: number;
};

export async function GET() {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      // Send a comment to open the stream and avoid buffering
      controller.enqueue(encoder.encode(": connected\n\n"));

      let isClosed = false;

      const sendEvent = () => {
        if (isClosed) return;
        const event: LightningEvent = {
          id: crypto.randomUUID(),
          lat: randomBetween(-80, 80),
          lon: randomBetween(-180, 180),
          intensity: Math.round(randomBetween(1, 10)),
          timestamp: Date.now()
        };
        const payload = `data: ${JSON.stringify(event)}\n\n`;
        controller.enqueue(encoder.encode(payload));
      };

      // Variable cadence to feel organic: 200ms - 1500ms between events
      let timer: ReturnType<typeof setTimeout> | undefined;
      const schedule = () => {
        const delay = Math.floor(randomBetween(200, 1500));
        timer = setTimeout(() => {
          sendEvent();
          schedule();
        }, delay);
      };
      schedule();

      // Keep-alive every 15s
      const keepAlive: ReturnType<typeof setInterval> = setInterval(() => {
        if (isClosed) return;
        controller.enqueue(encoder.encode(": ping\n\n"));
      }, 15000);

      let hardStop: ReturnType<typeof setTimeout> | undefined;

      // Close handler
      const close = () => {
        isClosed = true;
        if (timer) clearTimeout(timer);
        clearInterval(keepAlive);
        if (hardStop) clearTimeout(hardStop);
        try {
          controller.close();
        } catch {
          // ignore
        }
      };

      // Edge runtime: close on GC/finalization
      // Provide a 60s soft cap to avoid orphaned streams
      hardStop = setTimeout(() => {
        close();
      }, 60000);
    }
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no"
    }
  });
}

