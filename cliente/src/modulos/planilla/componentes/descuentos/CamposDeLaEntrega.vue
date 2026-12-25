<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDeDescuento } from '../../composables/descuentos/edicion-de-descuento';
import {
  AYUDA_DE_LA_ENTREGA,
  ENTREGA_NO_LO_DICE,
  NOMBRES_DE_ENTREGA,
  opcionesDe,
  pideReceptor,
} from '../../composables/embargos/textos-del-oficio';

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
      :ayuda="AYUDA_DE_LA_ENTREGA"
      :error="errores.entregaOrdenada"
    />
    <p v-if="edicion.entregaOrdenada === 'no_lo_dice'" role="status" class="text-sm text-amber-800 dark:text-amber-200">
      {{ ENTREGA_NO_LO_DICE }}
    </p>
    <CampoTexto
      v-if="pideReceptor(edicion.entregaOrdenada)"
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
