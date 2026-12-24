<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDeDescuento } from '../../composables/descuentos/edicion-de-descuento';
import { NOMBRES_DE_ENTREGA, opcionesDe } from '../../composables/embargos/textos-del-oficio';

/** A quién manda el oficio entregar lo retenido. */
defineProps<{ errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeDescuento>({ required: true });
const entregas = opcionesDe(NOMBRES_DE_ENTREGA);
</script>

<template>
  <div class="space-y-3">
    <CampoSelector
      v-model="edicion.entregaOrdenada"
      etiqueta="A quién manda entregar"
      requerido
      texto-vacio="Elija según el oficio"
      :opciones="entregas"
      ayuda="Lo que mande el oficio, no lo que pida el acreedor. Si solo manda retener y no dice a quién entregar, elija «Al juzgado» y pregúntele cómo hacerlo antes de entregar."
      :error="errores.entregaOrdenada"
    />
    <CampoTexto
      v-if="edicion.entregaOrdenada && edicion.entregaOrdenada !== 'al_beneficiario'"
      v-model="edicion.receptorOrdenado"
      :etiqueta="edicion.entregaOrdenada === 'al_juzgado' ? 'Juzgado que recibe' : 'Titular de la cuenta'"
      requerido
      :longitud-maxima="150"
      :error="errores.receptorOrdenado"
    />
    <CampoTexto
      v-if="edicion.entregaOrdenada === 'a_una_cuenta'"
      v-model="edicion.cuentaDeEntrega"
      etiqueta="Cuenta donde se deposita"
      requerido
      :longitud-maxima="60"
      :error="errores.cuentaDeEntrega"
    />
  </div>
</template>
