<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { tituloDeDocumento } from '../../composables/detalles-de-documento';
import { tituloDelRecibo } from '../../composables/saldos/edicion-de-recibo';
import { montoEscrito } from '../../composables/monto-escrito';
import type { Cruce } from '../../composables/saldos/usar-cruce';
import { MAXIMO_DEL_MOTIVO } from '../../textos';

/** Cruzar: un recibo paga una factura del otro tipo (control o fiscal). */
const props = defineProps<{ cruce: Cruce }>();
const { abierta, edicion, errores, enviando, recibo, facturas, cerrar, guardar } = props.cruce;
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Cruzar el saldo a favor" @cerrar="cerrar">
    <form id="form-de-cruce" class="space-y-4" novalidate @submit.prevent="guardar">
      <p v-if="recibo" class="text-sm" role="note">
        {{ tituloDelRecibo(recibo) }} tiene {{ formatearMonto(recibo.libre) }} a favor y pagará una factura
        {{ recibo.deControl ? 'fiscal' : 'de control' }}. Queda un documento de cruce con su motivo.
      </p>
      <CampoSelector
        v-model="edicion.cargoId"
        etiqueta="Factura que se paga"
        requerido
        :error="errores.cargoId"
        :opciones="[
          { valor: null, texto: 'Elija una factura' },
          ...facturas.map((factura) => ({
            valor: factura.id,
            texto: `${tituloDeDocumento(factura)} · debe ${formatearMonto(factura.saldo)}`,
          })),
        ]"
      />
      <CampoTexto
        :model-value="edicion.monto"
        etiqueta="Monto"
        tipo="number"
        paso="0.01"
        requerido
        :error="errores.monto"
        @update:model-value="edicion.monto = montoEscrito($event)"
      />
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        requerido
        multilinea
        :longitud-maxima="MAXIMO_DEL_MOTIVO"
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="cerrar">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-cruce" :cargando="enviando">Cruzar</BotonBase>
    </template>
  </VentanaModal>
</template>
