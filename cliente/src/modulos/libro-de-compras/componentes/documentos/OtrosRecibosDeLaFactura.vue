<script setup lang="ts">
import { computed } from 'vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { compararConLaFactura, MAXIMO_DE_OTROS_RECIBOS } from '../../composables/documentos/factura-de-recibo';
import type { DocumentoEnLista } from '../../servicios/documentos.api';
import { FACTURA_DE_RECIBO as TEXTOS } from '../../textos-de-respaldo';

/** Los demás recibos del proveedor que cubre la misma factura, con su suma a la vista contra el total escrito. */
const props = defineProps<{ recibos: DocumentoEnLista[]; suma: string; total: string }>();
const escogidos = defineModel<string[]>({ required: true });

const todos = computed({
  get: () => escogidos.value.length === Math.min(props.recibos.length, MAXIMO_DE_OTROS_RECIBOS),
  set: (marcar) => (escogidos.value = marcar ? marcables.value : []),
});
const marcables = computed(() => props.recibos.slice(0, MAXIMO_DE_OTROS_RECIBOS).map(({ id }) => id));
const lleno = computed(() => escogidos.value.length >= MAXIMO_DE_OTROS_RECIBOS);
const comparacion = computed(() => compararConLaFactura(props.suma, props.total));
const nombreDe = ({ serie, numero }: DocumentoEnLista) => (serie ? `${serie}-${numero}` : numero);
const CASILLA = 'size-5 shrink-0 rounded border-tierra-300 text-campo-600 focus:ring-campo-500';
</script>

<template>
  <details class="rounded-lg border border-tierra-200 p-3 text-sm dark:border-tierra-700">
    <summary class="cursor-pointer rounded font-medium focus-visible:ring-2 focus-visible:ring-campo-500">
      {{ TEXTOS.otrosRecibos }} ({{ recibos.length }})
    </summary>
    <label class="mt-3 flex items-center gap-2 font-medium">
      <input v-model="todos" type="checkbox" :class="CASILLA" />
      {{ recibos.length > MAXIMO_DE_OTROS_RECIBOS ? TEXTOS.primeros : TEXTOS.todos }}
    </label>
    <ul class="mt-2 max-h-56 space-y-2 overflow-y-auto">
      <li v-for="recibo in recibos" :key="recibo.id">
        <label class="flex items-center gap-2">
          <input
            v-model="escogidos"
            type="checkbox"
            :value="recibo.id"
            :disabled="lleno && !escogidos.includes(recibo.id)"
            :class="CASILLA"
          />
          <span class="min-w-0 flex-1 break-words">
            {{ nombreDe(recibo) }} del {{ formatearFecha(recibo.fechaEmision) }}
          </span>
          <span class="shrink-0 tabular-nums">{{ formatearMonto(recibo.total) }}</span>
        </label>
      </li>
    </ul>
  </details>
  <p
    v-if="escogidos.length > 0"
    role="status"
    class="text-sm font-medium"
    :class="comparacion.bien ? '' : 'text-red-700 dark:text-red-300'"
  >
    {{ comparacion.texto }}
  </p>
</template>
