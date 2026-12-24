<script setup lang="ts">
import { usarSesion } from '@/modulos/core/almacenes/sesion';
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
import { AYUDA_DE_ALIMENTOS_ATRASADOS } from '../../composables/descuentos/textos-de-descuentos';
import SelectorDeBeneficiario from './SelectorDeBeneficiario.vue';

/** Lo propio de un embargo: la orden del juzgado, a quién se entrega y qué alcanza. */
const props = defineProps<{ errores: Record<string, string>; esAlimentos: boolean }>();
const edicion = defineModel<EdicionDeDescuento>({ required: true });
const medida = computed(() => camposDeLaMedida(edicion.value, props.esAlimentos));
const puedeBuscarPersonas = usarSesion().puede('terceros.ver');
</script>

<template>
  <fieldset class="space-y-3">
    <legend class="text-sm font-semibold">La orden del juzgado</legend>
    <div class="grid gap-3 sm:grid-cols-2">
      <CampoTexto
        v-model="edicion.juzgado"
        etiqueta="Juzgado"
        requerido
        :longitud-maxima="120"
        :error="errores.juzgado"
      />
      <CampoTexto
        v-model="edicion.expediente"
        etiqueta="Número de expediente"
        requerido
        :longitud-maxima="60"
        :error="errores.expediente"
      />
    </div>
    <CampoTexto
      v-model="edicion.fechaDeNotificacion"
      etiqueta="Fecha en que la empresa recibió la orden"
      tipo="date"
      requerido
      ayuda="Primero van los alimentos; dentro de cada clase, la orden que la empresa recibió antes."
      :error="errores.fechaDeNotificacion"
    />
    <SelectorDeBeneficiario
      v-if="puedeBuscarPersonas"
      v-model="edicion.beneficiarioTerceroId"
      :etiqueta="esAlimentos ? 'Quién recibe la pensión' : 'Quién recibe lo embargado'"
      :ayuda="
        edicion.id && edicion.beneficiarioTerceroId
          ? `Hoy lo recibe ${edicion.beneficiarioNombre || 'el beneficiario registrado'}; busque otro solo para cambiarlo.`
          : 'Opcional al registrar, pero hace falta para pagar la retención. Puede ser el juzgado (depósito judicial) o el acreedor; anote lo que indique la orden.'
      "
      :error="errores.beneficiarioTerceroId"
    />
    <CampoTexto
      v-if="esAlimentos"
      v-model="edicion.alimentosAtrasadosDesde"
      etiqueta="Alimentos atrasados desde"
      tipo="date"
      :ayuda="AYUDA_DE_ALIMENTOS_ATRASADOS"
      :error="errores.alimentosAtrasadosDesde"
    />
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
      descripcion="Solo si la orden de alimentos lo dice (Código de Trabajo, arts. 82 y 97)."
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
  </fieldset>
</template>
