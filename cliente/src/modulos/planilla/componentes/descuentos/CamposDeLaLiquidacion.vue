<script setup lang="ts">
import { computed } from 'vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDeDescuento } from '../../composables/descuentos/edicion-de-descuento';
import {
  AYUDA_DE_MEDIDA,
  camposDeLaMedida,
  opcionesDeMedida,
} from '../../composables/descuentos/edicion-en-la-liquidacion';

/** Lo que la orden alcanza fuera del salario de cada mes: el finiquito, la bonificación, el aguinaldo y el Bono 14. */
const props = defineProps<{ errores: Record<string, string>; esAlimentos: boolean }>();
const edicion = defineModel<EdicionDeDescuento>({ required: true });
const medida = computed(() => camposDeLaMedida(edicion.value, props.esAlimentos));
</script>

<template>
  <div class="space-y-3">
    <CampoSelector
      v-model="edicion.enLaLiquidacion"
      etiqueta="En la liquidación (finiquito)"
      requerido
      texto-vacio="Elija según la orden"
      :opciones="opcionesDeMedida"
      :ayuda="
        edicion.enLaLiquidacion
          ? AYUDA_DE_MEDIDA[edicion.enLaLiquidacion]
          : 'Lea en la orden qué manda retener cuando la relación termina. No se propone ninguna: elegir mal retiene de menos o de más.'
      "
      :error="errores.enLaLiquidacion"
    />
    <CampoTexto
      v-if="medida.pideMonto"
      v-model="edicion.montoEnLaLiquidacion"
      etiqueta="Monto que la orden manda retener del finiquito"
      requerido
      modo-de-entrada="decimal"
      placeholder="0.00"
      :error="errores.montoEnLaLiquidacion"
    />
    <CampoInterruptor
      v-if="medida.pideIndemnizacion"
      v-model="edicion.alcanzaIndemnizacion"
      etiqueta="Alcanza la indemnización"
      descripcion="Solo si la orden de alimentos lo dice."
    />
    <p v-if="errores.alcanzaIndemnizacion" class="text-sm text-red-600" role="alert">
      {{ errores.alcanzaIndemnizacion }}
    </p>
    <CampoInterruptor
      v-model="edicion.incluyeBonificacion"
      etiqueta="Alcanza la bonificación incentivo"
      descripcion="Solo si la orden lo dice."
    />
    <CampoInterruptor
      v-model="edicion.alcanzaAguinaldoYBono14"
      etiqueta="Alcanza el aguinaldo y el Bono 14"
      descripcion="Solo si la orden lo dice."
    />
  </div>
</template>
