<script setup lang="ts">
import { SearchX } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { NOMBRES_DE_CONSTANCIA } from '../../composables/pagos/textos-de-pagos';
import type { ConstanciaDeEntrega } from '../../servicios/pagos.tipos';
import type { Recibo } from '../../servicios/planillas.api';

/**
 * Los recibos por pagar, con casilla por persona, buscador y atajos. En el efectivo sin banco cada persona dice si firmó o
 * puso huella (la constancia que pide la ley al entregar el pago).
 */
defineProps<{ recibos: Recibo[]; total: number; conConstancia: boolean; error?: string }>();
const emit = defineEmits<{ alternar: [id: string]; todos: []; ninguno: [] }>();
const elegidos = defineModel<string[]>({ required: true });
const constancias = defineModel<Record<string, ConstanciaDeEntrega | ''>>('constancias', { required: true });
const busqueda = defineModel<string>('busqueda', { required: true });

const OPCIONES: ConstanciaDeEntrega[] = ['firma', 'huella'];

function poner(id: string, constancia: ConstanciaDeEntrega): void {
  constancias.value = { ...constancias.value, [id]: constancias.value[id] === constancia ? '' : constancia };
}
function paraTodos(constancia: ConstanciaDeEntrega): void {
  constancias.value = Object.fromEntries(elegidos.value.map((id) => [id, constancia]));
}
</script>

<template>
  <fieldset class="space-y-3">
    <legend class="text-sm font-semibold">
      A quién se paga
      <span class="font-normal text-tierra-600 dark:text-tierra-300">({{ elegidos.length }} de {{ total }})</span>
    </legend>
    <CampoTexto v-model="busqueda" etiqueta="Buscar persona" tipo="search" placeholder="Nombre" />
    <div class="flex flex-wrap gap-2">
      <BotonBase variante="secundario" pequeno @click="emit('todos')">Marcar todos</BotonBase>
      <BotonBase variante="secundario" pequeno @click="emit('ninguno')">Quitar todos</BotonBase>
      <template v-if="conConstancia">
        <BotonBase variante="secundario" pequeno @click="paraTodos('firma')">Todos firmaron</BotonBase>
        <BotonBase variante="secundario" pequeno @click="paraTodos('huella')">Todos pusieron huella</BotonBase>
      </template>
    </div>
    <EstadoVacio
      v-if="!recibos.length"
      :icono="SearchX"
      titulo="Ningún recibo coincide"
      descripcion="Pruebe con otro nombre."
    />
    <ul
      v-else
      class="divide-y divide-tierra-200 rounded-2xl bg-white ring-1 ring-tierra-200/70 dark:divide-tierra-700 dark:bg-tierra-800/60 dark:ring-tierra-700"
    >
      <li v-for="recibo in recibos" :key="recibo.id" class="flex flex-wrap items-center gap-x-3 gap-y-2 p-3">
        <label class="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            class="size-5 shrink-0 accent-campo-700"
            :checked="elegidos.includes(recibo.id)"
            @change="emit('alternar', recibo.id)"
          />
          <span class="min-w-0 flex-1 break-words font-medium">{{ recibo.nombreDelTrabajador }}</span>
          <span class="shrink-0 tabular-nums">{{ recibo.neto === null ? '' : formatearMonto(recibo.neto) }}</span>
        </label>
        <div
          v-if="conConstancia && elegidos.includes(recibo.id)"
          class="flex w-full gap-1 sm:w-auto"
          role="group"
          :aria-label="`Constancia de ${recibo.nombreDelTrabajador}`"
        >
          <button
            v-for="opcion in OPCIONES"
            :key="opcion"
            type="button"
            class="min-h-10 flex-1 rounded-lg px-3 text-sm font-medium ring-1 sm:flex-none"
            :class="
              constancias[recibo.id] === opcion
                ? 'bg-campo-700 text-white ring-campo-700 dark:bg-campo-600'
                : 'bg-white text-tierra-800 ring-tierra-300 dark:bg-tierra-800 dark:text-tierra-100 dark:ring-tierra-600'
            "
            :aria-pressed="constancias[recibo.id] === opcion"
            @click="poner(recibo.id, opcion)"
          >
            {{ NOMBRES_DE_CONSTANCIA[opcion] }}
          </button>
        </div>
      </li>
    </ul>
    <p v-if="error" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ error }}</p>
  </fieldset>
</template>
