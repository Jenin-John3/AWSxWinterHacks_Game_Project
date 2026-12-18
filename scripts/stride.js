// Bake the shared 3D walk cycle for crowded AR lobbies, so every visible
// opponent only costs one canvas draw, with no extra live WebGL contexts.
import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { createServer } from "vite";
const server = await createServer({
  configFile: false,
  server: { host: "127.0.0.1", port: 0 },
  appType: "custom",
});
server.middlewares.use("/preview", (_, res) => {
  res.setHeader("Content-Type", "text/html");
  res.end("<!doctype html><body></body>");
});
await server.listen();
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage();
  await p.goto(
    "http://127.0.0.1:" + server.httpServer.address().port + "/preview",
  );
  const atlas = await p.evaluate(async () => {
    const T = await import("/node_modules/three/build/three.module.js");
    const { GLTFLoader } =
      await import("/node_modules/three/examples/jsm/loaders/GLTFLoader.js");
    const { operators, walk } = await import("/src/arena/operator.js");
    const glb = await new GLTFLoader().loadAsync("/operator.glb");
    const scene = new T.Scene(),
      camera = new T.OrthographicCamera(-0.72, 0.72, 2.04, -0.12, 0.1, 12);
    camera.position.z = 4;
    const sun = new T.DirectionalLight(0xfff4dd, 2.4);
    sun.position.set(-3, 6, 4);
    scene.add(sun, new T.HemisphereLight(0xe4f4ff, 0xa4a8b8, 1.8));
    const a = operators(scene, glb)();
    a.root.rotation.y = Math.PI;
    a.flash.visible = a.dot.visible = false;
    const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(128, 192);
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 768;
    const ctx = canvas.getContext("2d");
    for (let i = 0; i < 20; i++) {
      a.phase = ((i % 16) * Math.PI) / 8;
      a.speed = i < 16 ? 1 : 0;
      walk(a, 0, 0, false, 0, i * 150, 0);
      renderer.render(scene, camera);
      ctx.drawImage(
        renderer.domElement,
        (i % 5) * 128,
        Math.floor(i / 5) * 192,
      );
    }
    return canvas.toDataURL("image/webp", 0.93).split(",")[1];
  });
  writeFileSync("public/stride.webp", Buffer.from(atlas, "base64"));
} finally {
  await browser.close();
  await server.close();
}
