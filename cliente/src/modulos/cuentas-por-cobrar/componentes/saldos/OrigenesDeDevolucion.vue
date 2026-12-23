<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Origen } from '../../composables/saldos/edicion-de-devolucion';

/** De qué recibos y notas sale el dinero: se escribe cuánto de cada uno (vacío es «no tocar»). */
defineProps<{ origenes: Origen[]; errores: Record<string, string> }>();
const montos = defineModel<Record<string, string>>({ required: true });
const escribir = (clave: string, valor: string | number | null | undefined): void => {
  montos.value = { ...montos.value, [clave]: valor === null || valor === undefined ? '' : String(valor) };
};
</script>

<template>
  <ul class="space-y-2">
    <li
      v-for="origen in origenes"
      :key="origen.clave"
      class="rounded-xl p-3 ring-1 ring-tierra-200 dark:ring-tierra-700"
    >
      <p class="flex flex-wrap items-center gap-2 font-medium">
        {{ origen.titulo }}
        <InsigniaBase v-if="origen.pideSegundaPersona" tono="trigo">Pide otra persona</InsigniaBase>
      </p>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        {{ origen.detalle }} · a favor <strong>{{ formatearMonto(origen.libre) }}</strong>
      </p>
      <div class="mt-2 flex items-end gap-2">
        <div class="min-w-0 flex-1 sm:max-w-56">
          <CampoTexto
            :model-value="montos[origen.clave] ?? ''"
            :etiqueta="`Devolver de ${origen.titulo}`"
            tipo="number"
            paso="0.01"
            :error="errores[origen.clave]"
            @update:model-value="escribir(origen.clave, $event)"
          />
        </div>
        <BotonBase variante="secundario" @click="escribir(origen.clave, origen.libre)">Todo</BotonBase>
      </div>
    </li>
  </ul>
</template>
