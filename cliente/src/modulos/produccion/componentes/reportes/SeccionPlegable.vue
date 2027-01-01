<script setup lang="ts">
import { ref, useId } from 'vue';
import { ChevronDown } from 'lucide-vue-next';

/** Una parte del detalle que se abre al pedirla, para que no tape lo importante; en papel sale siempre. */
defineProps<{ titulo: string }>();
const abierta = ref(false);
const id = useId();
</script>

<template>
  <section class="space-y-2">
    <h2 class="text-base font-semibold">
      <button
        type="button"
        class="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-campo-500 print:min-h-0"
        :aria-expanded="abierta"
        :aria-controls="id"
        @click="abierta = !abierta"
      >
        {{ titulo }}
        <ChevronDown
          class="size-5 shrink-0 text-tierra-500 transition-transform print:hidden"
          :class="abierta ? 'rotate-180' : ''"
          aria-hidden="true"
        />
      </button>
    </h2>
    <div :id="id" class="space-y-2" :class="abierta ? '' : 'hidden print:block'"><slot /></div>
  </section>
</template>
