<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { EdicionDeDescarte } from '../../composables/cheques-anulados/edicion-de-decision';
import { fechaDeHoy } from '../../composables/dinero';
import { MAXIMO_DEL_MOTIVO } from '../../textos';
import {
  AYUDA_DE_LA_NATURALEZA,
  CAUSAS,
  NATURALEZAS,
  TEXTO_DE_NO_SE_DEBE,
  TEXTO_DE_PAGADA_ANTES,
  textoDePrescripcion,
} from '../../textos-de-cheques-de-apertura';
import CamposDelPagoSustituto from './CamposDelPagoSustituto.vue';

/** Descartar la deuda: la causa decide qué más se pide y qué texto se lee; al pie, lo que va a pasar. */
defineProps<{
  proveedores: OpcionBuscable<string>[];
  pagos: OpcionBuscable<string>[];
  cargandoPagos: boolean;
  montoDistinto: boolean;
  resumen: string;
  errores: Record<string, string>;
  enviando: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeDescarte>({ required: true });
const hoy = fechaDeHoy();
const causas = (Object.keys(CAUSAS) as (keyof typeof CAUSAS)[]).map((valor) => ({ valor, texto: CAUSAS[valor] }));
const naturalezas = (Object.keys(NATURALEZAS) as (keyof typeof NATURALEZAS)[]).map((valor) => ({
  valor,
  texto: NATURALEZAS[valor],
}));
const textoDeLaCausa = computed(() => {
  const inverso = edicion.value.cheque?.fechaDelInverso ?? '';
  if (edicion.value.causa === 'no_se_debe') return TEXTO_DE_NO_SE_DEBE.texto;
  if (edicion.value.causa === 'prescrita')
    return textoDePrescripcion(formatearFecha(edicion.value.cheque?.fecha ?? inverso)).texto;
  return edicion.value.causa === 'pagada_antes_del_corte' ? TEXTO_DE_PAGADA_ANTES.texto : '';
});
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="La deuda no se debe pagar" ancha @cerrar="emit('cerrar')">
    <form id="form-descartar-deuda" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <CampoSelector
        v-model="edicion.causa"
        etiqueta="Por qué no se debe pagar"
        :opciones="causas"
        requerido
        texto-vacio="Elija el motivo"
        :error="errores.causa"
      />
      <p v-if="textoDeLaCausa" class="rounded-lg bg-trigo-300/30 p-3 text-sm" role="note">{{ textoDeLaCausa }}</p>
      <CamposDelPagoSustituto
        v-if="edicion.causa === 'ya_pagada'"
        v-model="edicion"
        :pagos="pagos"
        :cargando-pagos="cargandoPagos"
        :monto-distinto="montoDistinto"
        :errores="errores"
        :hoy="hoy"
      />
      <template v-if="edicion.causa === 'pagada_antes_del_corte'">
        <CampoSelector
          v-model="edicion.proveedorId"
          etiqueta="Proveedor al que se pagó dos veces"
          :opciones="proveedores"
          requerido
          texto-vacio="Elija el proveedor"
          :error="errores.proveedorId"
        />
        <CampoSelector
          v-model="edicion.naturaleza"
          etiqueta="Qué es la deuda"
          :opciones="naturalezas"
          requerido
          texto-vacio="Elija una opción"
          :error="errores.naturaleza"
        />
        <p class="-mt-2 text-xs text-tierra-500">{{ AYUDA_DE_LA_NATURALEZA }}</p>
      </template>
      <CampoTexto
        v-if="edicion.causa === 'prescrita'"
        v-model="edicion.fecha"
        etiqueta="Fecha en que se cumplió el plazo"
        tipo="date"
        requerido
        :maximo="hoy"
        ayuda="No puede ser anterior a la fecha en que se anuló el cheque."
        :error="errores.fecha"
      />
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        requerido
        multilinea
        :longitud-maxima="MAXIMO_DEL_MOTIVO"
        ayuda="Cuente qué pasó; queda registrado en la auditoría."
        :error="errores.motivo"
      />
      <p v-if="resumen" class="rounded-lg bg-campo-50 p-3 text-sm dark:bg-campo-950" role="status">{{ resumen }}</p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-descartar-deuda" variante="peligro" :cargando="enviando">
        Descartar la deuda
      </BotonBase>
    </template>
  </VentanaModal>
</template>
