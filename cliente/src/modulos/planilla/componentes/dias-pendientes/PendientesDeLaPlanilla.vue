<script setup lang="ts">
import { precioAPoner } from '../../composables/dias-pendientes/precio-a-poner';
import { usarPendientesDeLaPlanilla } from '../../composables/dias-pendientes/usar-pendientes-de-la-planilla';
import VentanaDePrecio from '../labores/VentanaDePrecio.vue';
import GrupoDeRecargo from './GrupoDeRecargo.vue';
import PorAtender from './PorAtender.vue';
import PreciosPendientes from './PreciosPendientes.vue';
import VentanaDeAtencion from './VentanaDeAtencion.vue';
import VentanaDeRecargoEnGrupo from './VentanaDeRecargoEnGrupo.vue';

/** Lo del día de la cuadrilla que detiene o conviene resolver antes de cerrar esta planilla. */
const props = defineProps<{ desde: string; hasta: string; calculada?: boolean }>();
const emit = defineEmits<{ cambio: [] }>();
const pendientes = usarPendientesDeLaPlanilla(
  () => props,
  () => emit('cambio'),
);
const { precios, porAtender, grupos, sueltos, atiende, quienLoResuelve, advertencia, atencion, precio, recargo } =
  pendientes;
const { edicion: grupoEnEdicion, resultado, falta: faltaDelGrupo, enviando: pagandoAlGrupo } = recargo;
const { edicion, avisos, falta, enviando, conceptos, novedades } = atencion;
const { edicion: precioEnEdicion, opciones, errores, mensaje, pideMotivo, resumen } = precio;
const { avisosDelServidor, enviando: guardandoPrecio } = precio;
</script>

<template>
  <div v-if="precios.length || porAtender.length || edicion || precioEnEdicion || grupoEnEdicion" class="space-y-3">
    <PreciosPendientes :precios="precios" @poner="precio.abrir(precioAPoner($event))" />
    <section
      v-if="porAtender.length"
      class="space-y-2 rounded-2xl bg-trigo-300/30 p-4 dark:bg-trigo-500/10"
      aria-label="Pendientes del día de la cuadrilla"
    >
      <h2 class="font-semibold">Pendientes del día de la cuadrilla ({{ porAtender.length }})</h2>
      <p v-if="quienLoResuelve" class="text-sm">{{ quienLoResuelve }}</p>
      <GrupoDeRecargo
        v-for="grupo in grupos"
        :key="grupo.diaId"
        :grupo="grupo"
        :atiende="atiende"
        @pagar="recargo.abrir(grupo)"
        @atender="atencion.abrir('revision', $event)"
      />
      <PorAtender
        class="max-h-80 overflow-y-auto"
        :pendientes="sueltos"
        @atender="atencion.abrir('revision', $event)"
        @sin-trabajo="atencion.abrir('sin_trabajo', $event)"
      />
    </section>
    <VentanaDeAtencion
      v-model="edicion"
      :conceptos="conceptos"
      :novedades="novedades"
      :avisos="avisos"
      :falta="falta"
      :enviando="enviando"
      :advertencia="advertencia"
      @guardar="atencion.guardar"
      @cerrar="atencion.cerrar"
    />
    <VentanaDeRecargoEnGrupo
      v-model="grupoEnEdicion"
      :resultado="resultado"
      :falta="faltaDelGrupo"
      :enviando="pagandoAlGrupo"
      :advertencia="advertencia"
      @guardar="recargo.guardar"
      @cerrar="recargo.cerrar"
    />
    <VentanaDePrecio
      v-model="precioEnEdicion"
      :fincas="opciones"
      :errores="errores"
      :mensaje="mensaje"
      :pide-motivo="pideMotivo"
      :resumen="resumen"
      :avisos="avisosDelServidor"
      :enviando="guardandoPrecio"
      @guardar="precio.guardar"
      @cerrar="precio.cerrar"
    />
  </div>
</template>
