import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir, copyFile } from "node:fs/promises";
const files = {
  "config.json":
    "7135149f7cffa1a573466c6e4d8423ed73b62fd2332c575bf738a0d033f70df7",
  "tokenizer.json":
    "da0e79933b9ed51798a3ae27893d3c5fa4a201126cef75586296df9b4d2c62a0",
  "tokenizer_config.json":
    "9261e7d79b44c8195c1cada2b453e55b00aeb81e907a6664974b4d7776172ab3",
  "onnx/model_quantized.onnx":
    "afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1",
};
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
await mkdir("public/ort", { recursive: true });
for (const ext of ["wasm", "mjs"]) {
  const file = "ort-wasm-simd-threaded.asyncify." + ext;
  await copyFile(
    "node_modules/onnxruntime-web/dist/" + file,
    "public/ort/" + file,
  );
}
await mkdir("public/models/minilm-v1/onnx", { recursive: true });
for (const [file, hash] of Object.entries(files)) {
  const path = "public/models/minilm-v1/" + file;
  if (digest(await readFile(path).catch(() => Buffer.alloc(0))) === hash)
    continue;
  const res = await fetch(
    "https://huggingface.co/Xenova/all-MiniLM-L6-v2/resolve/751bff37182d3f1213fa05d7196b954e230abad9/" +
      file,
    { signal: AbortSignal.timeout(180000) },
  );
  const bytes = Buffer.from(await res.arrayBuffer());
  if (!res.ok || digest(bytes) !== hash)
    throw Error("Invalid model download " + file);
  await writeFile(path, bytes);
}
