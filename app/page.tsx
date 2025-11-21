import LightningGlobe from "@/components/LightningGlobe";

export default function Page() {
  return (
    <main style={{ height: "100dvh", width: "100vw", display: "flex", flexDirection: "column" }}>
      <header style={{ padding: "10px 16px", display: "flex", alignItems: "center", gap: 12 }}>
        <h1 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>Lightning Globe</h1>
        <span style={{ opacity: 0.7, fontSize: 12 }}>
          Real-time demo using Three.js + SSE
        </span>
      </header>
      <div style={{ flex: 1, minHeight: 0 }}>
        <LightningGlobe />
      </div>
      <footer style={{ padding: "8px 16px", fontSize: 12, opacity: 0.7 }}>
        Simulated feed. Replace with provider API/WebSocket as needed.
      </footer>
    </main>
  );
}

