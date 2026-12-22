<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { textoDeLinea, type EdicionDeLineas } from '../../composables/salidas/usar-lineas-del-libro';
import type { LineaDelLibro } from '../../servicios/compras.api';

/** Ligar a la compra las facturas del Libro de compras que están libres: se marcan las que corresponden. */
defineProps<{
  disponibles: LineaDelLibro[];
  cargando: boolean;
  puedeFiltrarPorVendedor: boolean;
  errores: Record<string, string>;
  enviando: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeLineas>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Ligar facturas del Libro de compras" ancha @cerrar="emit('cerrar')">
    <div class="space-y-3">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Marque las líneas de la factura del ganado (y del flete, si la hay). Una línea solo puede estar en una compra.
      </p>
      <CampoInterruptor
        v-if="puedeFiltrarPorVendedor"
        v-model="edicion.soloDelVendedor"
        etiqueta="Solo facturas del vendedor de esta compra"
      />
      <CampoTexto
        v-if="!puedeFiltrarPorVendedor || !edicion.soloDelVendedor"
        v-model="edicion.texto"
        etiqueta="Nombre del proveedor"
        tipo="search"
        ayuda="Con parte del nombre basta. Se muestran hasta 100 líneas, las más recientes."
        :longitud-maxima="100"
      />
      <div class="grid grid-cols-2 gap-3">
        <CampoTexto v-model="edicion.desde" etiqueta="Emitidas desde" tipo="date" />
        <CampoTexto v-model="edicion.hasta" etiqueta="Emitidas hasta" tipo="date" />
      </div>
      <p v-if="cargando" class="text-sm text-tierra-500" role="status">Buscando…</p>
      <p v-else-if="!disponibles.length" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">
        No hay líneas libres con esos filtros. Amplíe las fechas o cambie el nombre, o registre primero la factura en el
        Libro de compras; después ligue aquí.
      </p>
      <ul
        v-else
        class="max-h-96 divide-y divide-tierra-200 overflow-y-auto rounded-xl border border-tierra-200 dark:divide-tierra-700 dark:border-tierra-700"
      >
        <li v-for="linea in disponibles" :key="linea.lineaDeDocumentoId">
          <label
            class="flex min-h-12 cursor-pointer items-start gap-3 px-3 py-2 hover:bg-tierra-50 dark:hover:bg-tierra-800"
          >
            <input
              v-model="edicion.elegidas"
              type="checkbox"
              class="mt-1 size-5 shrink-0 accent-campo-600"
              :value="linea.lineaDeDocumentoId"
            />
            <span class="min-w-0">
              <span class="block break-words font-medium">{{ textoDeLinea(linea) }}</span>
              <span class="block text-xs text-tierra-500">
                Emitida el {{ formatearFecha(linea.fechaDeEmision) }} · {{ formatearMonto(linea.total) }}
              </span>
            </span>
          </label>
        </li>
      </ul>
      <p v-if="errores.lineas" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ errores.lineas }}</p>
    </div>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase :cargando="enviando" :deshabilitado="!edicion.elegidas.length" @click="emit('guardar')">
        Ligar {{ edicion.elegidas.length || '' }} {{ edicion.elegidas.length === 1 ? 'línea' : 'líneas' }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
