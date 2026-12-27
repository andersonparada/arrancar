<script setup lang="ts">
import { computed } from 'vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { EL_JUEZ_LO_CAMBIO } from '../../composables/embargos/correccion-de-lo-que-se-retiene';
import type { VentanaDeCorreccion } from '../../composables/embargos/usar-correccion-de-la-orden';
import { NOMBRES_DE_FORMA } from '../../composables/descuentos/nombres-de-forma';
import { camposDeLaMedida, opcionesDeMedida } from '../../composables/descuentos/edicion-en-la-liquidacion';

/** La cuota, el porcentaje o el total mal registrados. Antes de escribir, se pregunta si fue un error o un cambio. */
defineProps<{ errores: Record<string, string> }>();
const ventana = defineModel<VentanaDeCorreccion>({ required: true });
const formas = computed(() =>
  (['cuota', 'porcentaje', 'monto_mensual'] as const)
    .map((valor) => ({ valor, texto: NOMBRES_DE_FORMA[valor] }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es')),
);
const PREGUNTAS = [
  { valor: 'siempre' as const, texto: 'El oficio siempre dijo esto: me equivoqué al registrarlo' },
  { valor: 'juez' as const, texto: 'El juez lo cambió después' },
];
</script>

<template>
  <div class="space-y-3">
    <fieldset class="space-y-1">
      <legend class="text-sm font-semibold">¿Qué pasó?</legend>
      <label v-for="pregunta in PREGUNTAS" :key="pregunta.valor" class="flex min-h-11 items-center gap-2 text-sm">
        <input v-model="ventana.quePaso" type="radio" name="que-paso" class="size-4" :value="pregunta.valor" />
        {{ pregunta.texto }}
      </label>
    </fieldset>
    <p v-if="ventana.quePaso === 'juez'" class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10">
      {{ EL_JUEZ_LO_CAMBIO }}
    </p>
    <p v-else-if="errores.quePaso" class="text-sm text-red-600" role="alert">{{ errores.quePaso }}</p>
    <template v-if="ventana.quePaso === 'siempre'">
      <CampoSelector v-model="ventana.edicion.forma" etiqueta="Cómo se descuenta" requerido :opciones="formas" />
      <CampoTexto
        v-if="ventana.edicion.forma === 'porcentaje'"
        v-model="ventana.edicion.porcentaje"
        etiqueta="Porcentaje"
        requerido
        modo-de-entrada="decimal"
        :error="errores.porcentaje"
      />
      <CampoTexto
        v-else
        v-model="ventana.edicion.cuota"
        :etiqueta="ventana.edicion.forma === 'monto_mensual' ? 'Tope por mes (Q)' : 'Cuota (Q)'"
        requerido
        modo-de-entrada="decimal"
        :error="errores.cuota"
      />
      <CampoTexto
        v-model="ventana.edicion.montoTotal"
        etiqueta="Total de la orden (vacío si no lo dice)"
        modo-de-entrada="decimal"
        :error="errores.montoTotal"
      />
      <CampoSelector
        v-model="ventana.edicion.enLaLiquidacion"
        etiqueta="En el finiquito"
        requerido
        texto-vacio="Elija según la orden"
        :opciones="opcionesDeMedida"
        :error="errores.enLaLiquidacion"
      />
      <CampoTexto
        v-if="ventana.edicion.enLaLiquidacion === 'monto_ordenado'"
        v-model="ventana.edicion.montoEnLaLiquidacion"
        etiqueta="Monto que la orden manda retener del finiquito"
        requerido
        modo-de-entrada="decimal"
        :error="errores.montoEnLaLiquidacion"
      />
      <CampoInterruptor
        v-if="camposDeLaMedida(ventana.edicion, ventana.descuento.clase === 'embargo_alimentos').pideIndemnizacion"
        v-model="ventana.edicion.alcanzaIndemnizacion"
        etiqueta="Alcanza la indemnización"
        descripcion="Solo si la orden de alimentos lo dice."
      />
      <CampoTexto
        v-model="ventana.documentoDeRespaldo"
        etiqueta="Papel que demuestra el error"
        requerido
        :longitud-maxima="150"
        ayuda="Por ejemplo: «Oficio 123 del juzgado»."
        :error="errores.documentoDeRespaldo"
      />
    </template>
  </div>
</template>
