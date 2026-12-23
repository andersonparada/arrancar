<script setup lang="ts">
import { useId } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { ACEPTAR_PDF_O_FOTO } from '@/modulos/core/utilidades/documentos';
import { OPCIONES_DE_CAUSA, resumenDelCastigo } from '../../composables/castigos/edicion-de-castigo';
import type { Castigar } from '../../composables/castigos/usar-castigar';
import { montoEscrito } from '../../composables/monto-escrito';
import { VENTANAS_DE_CASTIGOS } from '../../textos-de-castigos';
import AvisosDelCobro from '../cobros/AvisosDelCobro.vue';
import EnlaceDeDatosFiscales from './EnlaceDeDatosFiscales.vue';

/** Castigar el saldo incobrable de un documento: lo que va a pasar, lo que advierte el servidor y el respaldo. */
const props = defineProps<{ castigar: Castigar }>();
const { abierta, edicion, errores, enviando, propuesta, guardar, cerrar } = props.castigar;
const { avisos, errorDeLaFecha, revisando } = props.castigar;
const idArchivo = useId();

function alElegirArchivo(evento: Event): void {
  edicion.value.archivo = (evento.target as HTMLInputElement).files?.[0] ?? null;
}
</script>

<template>
  <VentanaModal :abierta="abierta" :titulo="VENTANAS_DE_CASTIGOS.castigar" @cerrar="cerrar">
    <form v-if="propuesta" id="form-de-castigo" class="space-y-4" novalidate @submit.prevent="guardar">
      <p class="text-sm font-medium" role="status">{{ resumenDelCastigo(propuesta, edicion.monto) }}</p>
      <AvisosDelCobro :avisos="avisos" />
      <EnlaceDeDatosFiscales :avisos="avisos" />
      <CampoTexto
        :model-value="edicion.monto"
        etiqueta="Monto que se castiga"
        tipo="number"
        paso="0.01"
        modo-de-entrada="decimal"
        requerido
        :error="errores.monto"
        @update:model-value="edicion.monto = montoEscrito($event)"
      />
      <CampoSelector
        v-model="edicion.causa"
        etiqueta="Causa"
        requerido
        :opciones="OPCIONES_DE_CAUSA"
        :error="errores.causa"
      />
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Qué pasó"
        requerido
        multilinea
        :longitud-maxima="500"
        :error="errores.motivo"
      />
      <CampoTexto
        v-model="edicion.respaldo"
        etiqueta="Documento de respaldo"
        requerido
        :longitud-maxima="200"
        ayuda="Por ejemplo: dos cartas de cobro, demanda o acta."
        :error="errores.respaldo"
      />
      <div class="flex flex-col gap-1.5">
        <label :for="idArchivo" class="text-sm font-medium">Archivo del respaldo (PDF o foto, opcional)</label>
        <input
          :id="idArchivo"
          :key="String(abierta)"
          type="file"
          :accept="ACEPTAR_PDF_O_FOTO"
          class="text-sm"
          @change="alElegirArchivo"
        />
        <p v-if="errores.archivo" role="alert" class="text-sm font-medium text-red-700 dark:text-red-400">
          {{ errores.archivo }}
        </p>
      </div>
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Fecha del castigo"
        tipo="date"
        :ayuda="`Vacía es hoy. ${propuesta.motivoDeFechaMinima}`"
        :error="errorDeLaFecha ?? errores.fecha"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="cerrar">Cancelar</BotonBase>
      <BotonBase
        tipo="submit"
        form="form-de-castigo"
        variante="peligro"
        :cargando="enviando"
        :deshabilitado="revisando"
      >
        Castigar</BotonBase
      >
    </template>
  </VentanaModal>
</template>
