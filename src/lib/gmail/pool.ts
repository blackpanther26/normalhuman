export async function pool<A, B>(values: A[], fn: (v: A) => Promise<B>) {
  const results: B[] = [];
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(values.length, 4) }, async () => {
      while (i < values.length) {
        const pos = i++;
        results[pos] = await fn(values[pos]!);
      }
    }),
  );
  return results;
}
