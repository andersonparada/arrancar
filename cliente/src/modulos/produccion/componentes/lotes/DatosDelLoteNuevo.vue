<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { EdicionDeLote } from '../../composables/lotes/edicion-de-lote';
import type { ParaAnotar, PropuestaDeLote } from '../../servicios/lotes.api';

/** La fecha y las bodegas, plegadas porque casi siempre son las mismas, y lo que pida el producto. */
const props = defineProps<{ opciones: ParaAnotar; propuesta: PropuestaDeLote; errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeLote>({ required: true });
const bodegas = computed(() => props.opciones.bodegas.map((b) => ({ valor: b.id as string | null, texto: b.nombre })));
const nombreDe = (id: string | null) => props.opciones.bodegas.find((b) => b.id === id)?.nombre ?? 'sin elegir';
const resumen = computed(() => {
  const { fecha, bodegaDeInsumosId: de, bodegaDeProductoId: a } = edicion.value;
  const lugar = de === a ? nombreDe(de) : `${nombreDe(de)} → ${nombreDe(a)}`;
  return `${fecha === props.opciones.hoy ? 'Hoy' : formatearFecha(fecha)} · ${lugar}`;
});
const faltanBodegas = computed(() => !edicion.value.bodegaDeInsumosId || !edicion.value.bodegaDeProductoId);
const hayError = computed(() => ['fecha', 'bodegaDeInsumosId', 'bodegaDeProductoId'].some((c) => props.errores[c]));
/** Se abre solo cuando hay algo que corregir y no se cierra bajo los dedos al corregirlo. */
const abierto = ref(false);
watch(
  () => faltanBodegas.value || hayError.value,
  (hace) => hace && (abierto.value = true),
  { immediate: true },
);
const alAbrirOCerrar = (evento: Event): void => void (abierto.value = (evento.target as HTMLDetailsElement).open);
</script>

<template>
  <div class="space-y-4">
    <details :open="abierto" class="rounded-xl ring-1 ring-tierra-200 dark:ring-tierra-700" @toggle="alAbrirOCerrar">
      <summary class="cursor-pointer px-3 py-2.5 text-sm">
        {{ resumen }} <span class="font-medium text-campo-800 dark:text-campo-300">· Cambiar</span>
      </summary>
      <div class="space-y-4 p-3 pt-1">
        <CampoTexto
          :model-value="edicion.fecha"
          etiqueta="¿Cuándo se hizo?"
          tipo="date"
          :error="errores.fecha"
          @update:model-value="edicion = { ...edicion, fecha: $event ?? '' }"
        />
        <CampoSelector
          v-model="edicion.bodegaDeInsumosId"
          etiqueta="Los ingredientes salen de"
          :opciones="bodegas"
          :error="errores.bodegaDeInsumosId"
          texto-vacio="Elija la bodega"
        />
        <CampoSelector
          v-model="edicion.bodegaDeProductoId"
          etiqueta="Lo hecho entra a"
          :opciones="bodegas"
          :error="errores.bodegaDeProductoId"
          texto-vacio="Elija la bodega"
        />
      </div>
    </details>
    <CampoTexto
      v-if="propuesta.pideCodigoDeLote && !edicion.sePerdioTodo"
      :model-value="edicion.codigoDeLote"
      etiqueta="Código del lote"
      :error="errores.codigoDeLote"
      @update:model-value="edicion = { ...edicion, codigoDeLote: $event ?? '' }"
    />
    <CampoTexto
      v-if="propuesta.llevaVencimiento && !edicion.sePerdioTodo"
      :model-value="edicion.venceEl"
      etiqueta="Vence el"
      tipo="date"
      :error="errores.venceEl"
      @update:model-value="edicion = { ...edicion, venceEl: $event ?? '' }"
    />
    <details v-if="propuesta.gastos && !edicion.sePerdioTodo">
      <summary class="cursor-pointer text-sm font-medium">Sueldos y gas de este lote</summary>
      <div class="space-y-3 pt-3">
        <CampoTexto
          :model-value="edicion.manoDeObra"
          etiqueta="Sueldos"
          ayuda="Incluya sueldo, IGSS patronal y prestaciones."
          modo-de-entrada="decimal"
          @update:model-value="edicion = { ...edicion, manoDeObra: $event ?? '' }"
        />
        <CampoTexto
          :model-value="edicion.gastosIndirectos"
          etiqueta="Gas, luz y otros"
          modo-de-entrada="decimal"
          @update:model-value="edicion = { ...edicion, gastosIndirectos: $event ?? '' }"
        />
      </div>
    </details>
  </div>
</template>
