<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDeDescuento } from '../../composables/descuentos/edicion-de-descuento';
import { NOMBRES_DE_ORIGEN_DE_LA_HORA, opcionesDe } from '../../composables/embargos/textos-del-oficio';

/** Cuándo y quién recibió el oficio; la hora es solo prueba. */
defineProps<{
  errores: Record<string, string>;
  /** La fecha de recepción de una orden aplicada se corrige por aparte. */
  sinFecha?: boolean;
}>();
const edicion = defineModel<EdicionDeDescuento>({ required: true });
const origenes = opcionesDe(NOMBRES_DE_ORIGEN_DE_LA_HORA);
</script>

<template>
  <fieldset class="space-y-3">
    <legend class="text-sm font-semibold">Cómo se recibió</legend>
    <CampoTexto
      v-if="!sinFecha"
      v-model="edicion.fechaDeNotificacion"
      etiqueta="Fecha en que se recibió la orden"
      tipo="date"
      requerido
      ayuda="Escriba el día en que la recibió el primer centro de trabajo, aunque a la oficina llegara después."
      :error="errores.fechaDeNotificacion"
    />
    <CampoTexto
      v-model="edicion.recibidaPor"
      etiqueta="Quién la recibió (nombre y puesto)"
      requerido
      :longitud-maxima="150"
      :error="errores.recibidaPor"
    />
    <div class="grid gap-3 sm:grid-cols-2">
      <CampoTexto
        v-model="edicion.recibidaALas"
        etiqueta="Hora (opcional)"
        placeholder="14:30"
        modo-de-entrada="text"
        :error="errores.recibidaALas"
      />
      <CampoSelector
        v-if="edicion.recibidaALas"
        v-model="edicion.origenDeLaHora"
        etiqueta="De dónde sale la hora"
        requerido
        texto-vacio="Elija"
        :opciones="origenes"
        :error="errores.origenDeLaHora"
      />
    </div>
  </fieldset>
</template>
