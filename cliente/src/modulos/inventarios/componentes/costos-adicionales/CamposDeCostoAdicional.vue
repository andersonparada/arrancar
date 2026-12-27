<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { EdicionDeCostoAdicional } from '../../composables/costos-adicionales/edicion-de-costo-adicional';

/** El encabezado del costo adicional: cuándo, qué lo respalda y cuánto es. */
defineProps<{ errores: Record<string, string>; opcionesDeLineas: OpcionDeRegistro[]; conLibro: boolean }>();
const edicion = defineModel<EdicionDeCostoAdicional>({ required: true });
</script>

<template>
  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
    <CampoTexto v-model="edicion.fecha" etiqueta="Fecha" tipo="date" requerido :error="errores.fecha" />
    <CampoTexto
      v-model="edicion.monto"
      etiqueta="Monto (Q)"
      tipo="number"
      paso="any"
      requerido
      :error="errores.monto"
    />
    <fieldset v-if="conLibro" class="space-y-2 sm:col-span-2">
      <legend class="text-sm font-medium">Qué respalda el costo</legend>
      <div class="grid gap-2 sm:grid-cols-2">
        <label
          class="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg p-3 ring-1 ring-tierra-200 has-[:checked]:bg-campo-50 has-[:checked]:ring-campo-500 dark:ring-tierra-700 dark:has-[:checked]:bg-campo-900/40"
        >
          <input v-model="edicion.origen" type="radio" name="origen-del-costo" value="linea" class="size-4" />
          <span>Una línea de factura del libro (flete, seguro)</span>
        </label>
        <label
          class="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg p-3 ring-1 ring-tierra-200 has-[:checked]:bg-campo-50 has-[:checked]:ring-campo-500 dark:ring-tierra-700 dark:has-[:checked]:bg-campo-900/40"
        >
          <input v-model="edicion.origen" type="radio" name="origen-del-costo" value="soporte" class="size-4" />
          <span>Otro documento (DUCA, póliza)</span>
        </label>
      </div>
    </fieldset>
    <div class="sm:col-span-2">
      <CampoSelector
        v-if="conLibro && edicion.origen === 'linea'"
        v-model="edicion.lineaId"
        etiqueta="Línea de la factura"
        :opciones="opcionesDeLineas"
        requerido
        :error="errores.lineaId"
      />
      <CampoTexto
        v-else
        v-model="edicion.soporte"
        etiqueta="Documento que lo respalda"
        requerido
        placeholder="DUCA 26-0000123"
        :error="errores.soporte"
      />
    </div>
    <div class="sm:col-span-2">
      <CampoTexto v-model="edicion.observaciones" etiqueta="Observaciones" multilinea :error="errores.observaciones" />
    </div>
  </div>
</template>
