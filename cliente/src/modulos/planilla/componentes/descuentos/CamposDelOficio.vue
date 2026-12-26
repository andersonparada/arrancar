<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDeDescuento } from '../../composables/descuentos/edicion-de-descuento';
import { preguntaQueTrae } from '../../composables/embargos/edicion-del-oficio';
import { NOMBRES_DE_RESPUESTA, opcionesDe } from '../../composables/embargos/textos-del-oficio';

/** El oficio del juzgado: de dónde viene, su número y su fecha. */
defineProps<{
  errores: Record<string, string>;
  /** En una orden ya aplicada el juzgado y el expediente no se corrigen. */
  sinExpediente?: boolean;
}>();
const edicion = defineModel<EdicionDeDescuento>({ required: true });
const respuestas = opcionesDe(NOMBRES_DE_RESPUESTA);
</script>

<template>
  <fieldset class="space-y-3">
    <legend class="text-sm font-semibold">El oficio</legend>
    <div class="grid gap-3 sm:grid-cols-2">
      <CampoTexto
        v-if="!sinExpediente"
        v-model="edicion.juzgado"
        etiqueta="Juzgado"
        requerido
        :longitud-maxima="120"
        :error="errores.juzgado"
      />
      <CampoTexto
        v-if="!sinExpediente"
        v-model="edicion.expediente"
        etiqueta="Número de expediente"
        requerido
        :longitud-maxima="60"
        :error="errores.expediente"
      />
      <CampoTexto
        v-if="!edicion.oficioSinNumero"
        v-model="edicion.oficioNumero"
        etiqueta="Número del oficio"
        requerido
        :longitud-maxima="60"
        :error="errores.oficioNumero"
      />
      <CampoTexto
        v-model="edicion.oficioFecha"
        etiqueta="Fecha del oficio"
        tipo="date"
        requerido
        :error="errores.oficioFecha"
      />
    </div>
    <CampoInterruptor v-model="edicion.oficioSinNumero" etiqueta="El oficio no trae número" />
    <CampoSelector
      v-if="preguntaQueTrae(edicion)"
      v-model="edicion.queTraeElOficio"
      etiqueta="Ya hay una orden vigente con ese expediente. ¿Qué trae este oficio?"
      requerido
      texto-vacio="Elija según el oficio"
      :opciones="respuestas"
      :ayuda="
        edicion.queTraeElOficio === 'solo_el_aumento'
          ? 'Registre solo lo que aumenta. Cuenta desde el día en que se recibió este oficio.'
          : 'Nunca se registra el nuevo total encima de la orden vigente: se registra solo lo que aumenta.'
      "
      :error="errores.queTraeElOficio"
    />
  </fieldset>
</template>
