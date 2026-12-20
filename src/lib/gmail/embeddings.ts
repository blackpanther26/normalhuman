async function load(progress: (message: string) => void) {
  const { env, BertTokenizer, AutoModel, FeatureExtractionPipeline } =
    await import("@huggingface/transformers");
  env.allowRemoteModels = false;
  env.allowLocalModels = true;
  env.localModelPath = self.location.origin + "/models/";
  env.useBrowserCache = true;
  const wasm = env.backends.onnx.wasm!;
  wasm.numThreads = 1;
  wasm.wasmPaths = self.location.origin + "/ort/";
  const read = async (file: string) => {
    const r = await fetch("/models/minilm-v1/" + file, {
      cache: "force-cache",
    });
    if (!r.ok) throw Error("Missing tokenizer");
    return r.json();
  };
  const tokenizer = new BertTokenizer(
    await read("tokenizer.json"),
    await read("tokenizer_config.json"),
  );
  const model = await AutoModel.from_pretrained("minilm-v1", {
    device: "wasm",
    dtype: "q8",
    progress_callback: (info) => {
      if (info.status === "progress") {
        progress(
          "Loading " +
            info.file.split("/").at(-1) +
            " " +
            Math.round(info.progress || 0) +
            "%",
        );
      }
    },
  });
  return new FeatureExtractionPipeline({
    model,
    tokenizer,
    task: "feature-extraction",
  });
}
let model: ReturnType<typeof load> | undefined;
export async function vectors(
  texts: string[],
  progress: (message: string) => void,
) {
  const run = await (model ??= load(progress));
  const output = await run(texts, { pooling: "mean", normalize: true });
  const values = output.tolist() as number[][];
  if (
    values.some(
      (v) =>
        v.length !== 384 ||
        !v.every(Number.isFinite) ||
        Math.abs(Math.hypot(...v) - 1) > 0.001,
    )
  )
    throw Error("Invalid vector");
  return values;
}

export function resetModel() {
  model = undefined;
}
