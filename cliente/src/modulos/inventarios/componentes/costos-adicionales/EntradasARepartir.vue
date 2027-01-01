<script setup lang="ts">
import { errorDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import { Inbox } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { formatearCantidadDeInventario, formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  AVISO_DE_FLETE_SOBRE_SALDOS,
  eligeSaldoInicial,
  type EntradaARepartir,
} from '../../composables/costos-adicionales/edicion-de-costo-adicional';
import { estadoDelReparto } from '../../composables/costos-adicionales/partes-a-mano';

/** Las recepciones que pueden recibir el costo: buscar, marcar varias a la vez y, a mano, escribir la parte de cada una. */
const props = defineProps<{
  entradas: EntradaARepartir[];
  hayEntradas: boolean;
  elegidas: string[];
  base: string;
  monto: string;
  cargando: boolean;
  error?: string;
}>();
const partes = defineModel<Record<string, string>>('partes', { required: true });
const busqueda = defineModel<string>('busqueda', { required: true });
const desde = defineModel<string>('desde', { required: true });
const conSaldos = defineModel<boolean>('conSaldos', { required: true });
const emit = defineEmits<{ alternar: [id: string]; marcarTodas: []; quitarTodas: [] }>();
const estaElegida = (id: string): boolean => props.elegidas.includes(id);
</script>

<template>
  <section aria-labelledby="titulo-de-entradas" class="space-y-3">
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <h2 id="titulo-de-entradas" class="font-semibold">Entradas que reciben el costo</h2>
      <p class="text-sm text-tierra-600 dark:text-tierra-300" aria-live="polite">
        {{ elegidas.length === 1 ? '1 marcada' : `${elegidas.length} marcadas` }}
      </p>
    </div>
    <div class="grid gap-3 sm:grid-cols-2" role="search">
      <CampoTexto
        v-model="busqueda"
        etiqueta="Buscar"
        tipo="search"
        placeholder="Artículo, proveedor, factura, lote o bodega"
      />
      <CampoTexto v-model="desde" etiqueta="Recepciones desde" tipo="date" />
    </div>
    <label class="flex min-h-11 items-center gap-2 text-sm">
      <input v-model="conSaldos" type="checkbox" class="size-5" />
      Incluir el saldo inicial
    </label>
    <p v-if="eligeSaldoInicial(entradas, elegidas)" role="note" class="rounded-lg bg-trigo-300/30 p-2 text-sm">
      {{ AVISO_DE_FLETE_SOBRE_SALDOS }}
    </p>
    <p v-if="error" role="alert" class="text-sm text-red-700 dark:text-red-300">{{ error }}</p>
    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="!entradas.length"
      :icono="Inbox"
      :titulo="hayEntradas ? 'Ninguna entrada coincide con la búsqueda' : 'No hay recepciones en ese período'"
      :descripcion="
        hayEntradas
          ? 'Pruebe con otro nombre, código o lote.'
          : 'El costo se reparte entre mercadería ya recibida. Reciba la compra desde «Por recibir» o cambie la fecha de inicio.'
      "
    />
    <template v-else>
      <div class="flex flex-wrap gap-2">
        <BotonBase variante="secundario" @click="emit('marcarTodas')"
          >Marcar las {{ entradas.length }} que se ven</BotonBase
        >
        <BotonBase variante="secundario" @click="emit('quitarTodas')">Quitar las que se ven</BotonBase>
      </div>
      <ul
        class="divide-y divide-tierra-100 rounded-lg ring-1 ring-tierra-200 dark:divide-tierra-800 dark:ring-tierra-700"
      >
        <li
          v-for="entrada in entradas"
          :key="entrada.movimientoId"
          class="flex flex-wrap items-center gap-x-4 gap-y-2 p-3"
        >
          <label class="flex min-h-11 min-w-0 flex-1 basis-60 cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              class="mt-1 size-5"
              :checked="estaElegida(entrada.movimientoId)"
              @change="emit('alternar', entrada.movimientoId)"
            />
            <span class="min-w-0">
              <span class="block font-medium">
                {{ entrada.articuloNombre }}
                <span class="text-sm font-normal text-tierra-500">({{ entrada.articuloCodigo }})</span>
              </span>
              <span class="block text-sm text-tierra-600 dark:text-tierra-300">
                <template v-if="entrada.deSaldoInicial">Saldo inicial · </template>
                <template v-if="entrada.deLaFactura">{{ entrada.deLaFactura }} · </template>
                {{ formatearFecha(entrada.fecha) }} ·
                {{ formatearCantidadDeInventario(entrada.cantidad, entrada.unidadBaseNombre) }}
                <template v-if="entrada.costoTotal !== null"> · {{ formatearMonto(entrada.costoTotal) }}</template>
                <template v-if="entrada.loteCodigo"> · lote {{ entrada.loteCodigo }}</template>
                <template v-if="entrada.bodegaNombre"> · {{ entrada.bodegaNombre }}</template>
              </span>
            </span>
          </label>
          <div v-if="base === 'manual' && estaElegida(entrada.movimientoId)" class="w-full sm:w-40">
            <CampoTexto
              v-model="partes[entrada.movimientoId]"
              :etiqueta="`Parte de ${entrada.articuloNombre} (Q)`"
              tipo="number"
              paso="any"
              :revisar="errorDeMonto"
            />
          </div>
        </li>
      </ul>
      <p v-if="base === 'manual'" class="text-sm font-medium" aria-live="polite">
        {{ estadoDelReparto({ elegidas, partes, monto }) }}
      </p>
    </template>
  </section>
</template>
