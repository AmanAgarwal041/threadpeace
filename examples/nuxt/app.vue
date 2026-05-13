<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';

useHead({
  script: [
    {
      type: 'threadpeace',
      src: 'https://www.googletagmanager.com/gtag/js?id=G-XXXX',
      tagPosition: 'bodyClose',
    },
    {
      type: 'threadpeace',
      innerHTML: `
        window.dataLayer = window.dataLayer || [];
        function gtag(){ window.dataLayer.push(arguments); }
        gtag('js', new Date());
        gtag('config', 'G-XXXX');
      `,
      tagPosition: 'bodyClose',
    },
  ],
});

const offloadResult = ref('idle');
const taskStatus = ref('idle');
const progress = ref(0);
const poolStats = ref({ total: 0, idle: 0, busy: 0, queued: 0 });

let processRows: ((rows: number[]) => Promise<number>) | null = null;
let activeHandle: { cancel: () => void } | null = null;
let cleanupStats: (() => void) | null = null;

onMounted(async () => {
  const { debugBus, getPoolStats, offload } = await import('threadpeace');

  processRows = offload((rows: number[]) =>
    rows.reduce((acc, n) => acc + n * n, 0),
  );

  const refresh = () => {
    poolStats.value = getPoolStats();
  };
  refresh();

  const unsubs = (['worker:spawn', 'worker:acquire', 'worker:release', 'worker:terminate'] as const)
    .map((type) => debugBus.on(type, refresh));
  cleanupStats = () => unsubs.forEach((fn) => fn());
});

onUnmounted(() => cleanupStats?.());

async function runOffload() {
  if (!processRows) return;
  offloadResult.value = 'running...';
  const rows = Array.from({ length: 500_000 }, (_, i) => i);
  const result = await processRows(rows);
  offloadResult.value = `sum of squares: ${result}`;
}

async function runTask() {
  const { task } = await import('threadpeace');

  progress.value = 0;
  taskStatus.value = 'running...';

  activeHandle = task(
    (count: number) => {
      for (let i = 0; i < count; i++) {
        let x = 0;
        for (let j = 0; j < 10_000; j++) x += Math.sqrt(j);
        report(i / count);
      }
      return { total: count };
    },
    [100],
  )
    .on('progress', (pct) => {
      progress.value = Math.round(pct * 100);
    })
    .on('complete', (result) => {
      taskStatus.value = `done - ${result.total} steps`;
    })
    .on('error', (error) => {
      taskStatus.value = `error: ${error.message}`;
    });
}

function cancelTask() {
  activeHandle?.cancel();
  taskStatus.value = 'cancelled';
}
</script>

<template>
  <main class="page">
    <h1>threadpeace - Nuxt demo</h1>

    <section class="pool">
      <strong>Pool:</strong>
      <span>workers={{ poolStats.total }}</span>
      <span>idle={{ poolStats.idle }}</span>
      <span>busy={{ poolStats.busy }}</span>
      <span>queued={{ poolStats.queued }}</span>
    </section>

    <section>
      <h2>offload()</h2>
      <button type="button" @click="runOffload">Run off-thread</button>
      <pre>{{ offloadResult }}</pre>
    </section>

    <section>
      <h2>task() with progress</h2>
      <button type="button" @click="runTask">Start</button>
      <button type="button" @click="cancelTask">Cancel</button>
      <progress :value="progress" max="100" />
      <pre>{{ taskStatus }}</pre>
    </section>
  </main>
</template>

<style scoped>
.page {
  font-family: ui-sans-serif, system-ui, sans-serif;
  padding: 2rem;
}

.pool {
  display: flex;
  gap: 0.75rem;
  flex-wrap: wrap;
  padding: 0.75rem 1rem;
  margin-bottom: 1rem;
  background: #f1f5f9;
  border-radius: 6px;
}

section {
  margin-bottom: 1.5rem;
}

button {
  margin-right: 0.5rem;
}

progress {
  display: block;
  width: 300px;
  margin-top: 0.75rem;
}
</style>
