<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { resumenDeRecuperar } from '../../composables/castigos/edicion-de-castigo';
import type { FichaDeCastigo } from '../../composables/castigos/usar-ficha-de-castigo';
import { montoEscrito } from '../../composables/monto-escrito';
import type { Castigo } from '../../servicios/tipos-de-castigos';
import { VENTANAS_DE_CASTIGOS } from '../../textos-de-castigos';

/** Lo que se logra cobrar de una deuda castigada: vuelve a quedar por cobrar. */
const props = defineProps<{ recuperar: FichaDeCastigo['recuperar']; castigo: Castigo }>();
const { abierta, edicion, errores, enviando, guardar, cerrar } = props.recuperar;
</script>

<template>
  <VentanaModal :abierta="abierta" :titulo="VENTANAS_DE_CASTIGOS.recuperar" @cerrar="cerrar">
    <form id="form-de-recuperacion" class="space-y-4" novalidate @submit.prevent="guardar">
      <p class="text-sm font-medium" role="status">{{ resumenDeRecuperar(castigo, edicion.monto) }}</p>
      <CampoTexto
        :model-value="edicion.monto"
        etiqueta="Monto que se recupera"
        tipo="number"
        paso="0.01"
        modo-de-entrada="decimal"
        requerido
        :error="errores.monto"
        @update:model-value="edicion.monto = montoEscrito($event)"
      />
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        requerido
        multilinea
        :longitud-maxima="300"
        :error="errores.motivo"
      />
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Fecha"
        tipo="date"
        :ayuda="`Si el cliente ya pagó, use la fecha del pago. No antes del castigo (${formatearFecha(castigo.fecha)}).`"
        :error="errores.fecha"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="cerrar">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-recuperacion" :cargando="enviando">Registrar recuperación</BotonBase>
    </template>
  </VentanaModal>
</template>
