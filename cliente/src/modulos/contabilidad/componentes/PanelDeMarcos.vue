<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoNumero from '@/modulos/core/componentes/CampoNumero.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import {
  EDICIONES_A_ELEGIR,
  MARCOS_A_ELEGIR,
  nombreDelMarco,
  type FormularioDeMarco,
} from '../composables/edicion-de-marco';
import type { MarcoContable } from '../servicios/estados.api';
import type { MarcoDelEjercicio } from '../servicios/marcos.api';

/**
 * El marco con que se preparan los estados financieros, por ejercicio. Solo cambia en ejercicios sin partidas
 * contabilizadas: eso lo decide el servidor, que explica el motivo si lo rechaza.
 */
defineProps<{
  filas: Array<MarcoDelEjercicio & { vigencia: string }>;
  marcoPorOmision: MarcoContable;
  cargando: boolean;
  fallo: boolean;
  enviando: boolean;
  puedeGuardar: boolean;
  puedeEditar: boolean;
  errores: Record<string, string>;
}>();
defineEmits<{ guardar: []; reintentar: [] }>();
const formulario = defineModel<FormularioDeMarco>({ required: true });
</script>

<template>
  <TarjetaBase class="mt-6 max-w-3xl" aria-labelledby="titulo-marcos">
    <h2 id="titulo-marcos" class="font-semibold">Marco contable por ejercicio</h2>
    <p class="mt-1 text-sm text-tierra-600 dark:text-tierra-300">
      Con qué marco se preparan los estados financieros. La empresa lleva una sola contabilidad, por eso el marco solo
      se cambia desde un ejercicio que todavía no tiene partidas contabilizadas.
    </p>

    <div v-if="cargando" class="mt-4 h-12 animate-pulse rounded-lg bg-tierra-100 dark:bg-tierra-800" role="status">
      <span class="sr-only">Trayendo el marco contable</span>
    </div>
    <div v-else-if="fallo" class="mt-4 text-sm text-red-700 dark:text-red-300" role="alert">
      <p>No se pudo traer el marco contable. Revise su conexión e intente de nuevo.</p>
      <BotonBase class="mt-2" variante="secundario" @click="$emit('reintentar')">Reintentar</BotonBase>
    </div>
    <template v-else>
      <ul class="mt-4 space-y-2 text-sm" aria-label="Marcos por ejercicio">
        <li v-if="!filas.length" class="flex flex-wrap items-center gap-2">
          <InsigniaBase>Por omisión</InsigniaBase>
          {{ nombreDelMarco(marcoPorOmision, null) }}: lo que define la instalación mientras no se elija otro.
        </li>
        <li v-for="fila in filas" :key="fila.desdeEjercicio" class="flex flex-wrap items-center gap-2">
          <InsigniaBase tono="campo">{{ fila.vigencia }}</InsigniaBase>
          {{ fila.rotulo }}
        </li>
      </ul>

      <form
        v-if="puedeEditar"
        class="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3 [&>*]:min-w-0"
        novalidate
        @submit.prevent="$emit('guardar')"
      >
        <CampoNumero
          v-model="formulario.ejercicio"
          etiqueta="Desde el ejercicio"
          requerido
          ayuda="Rige desde ese año hasta el siguiente cambio."
          :error="errores.ejercicio"
        />
        <CampoSelector v-model="formulario.marco" etiqueta="Marco" requerido :opciones="MARCOS_A_ELEGIR" />
        <CampoSelector
          v-if="formulario.marco === 'niif_pymes'"
          v-model="formulario.edicion"
          etiqueta="Edición"
          :opciones="EDICIONES_A_ELEGIR"
        />
        <div class="flex justify-end sm:col-span-3">
          <BotonBase tipo="submit" :cargando="enviando" :deshabilitado="!puedeGuardar">Cambiar el marco</BotonBase>
        </div>
      </form>
    </template>
  </TarjetaBase>
</template>
