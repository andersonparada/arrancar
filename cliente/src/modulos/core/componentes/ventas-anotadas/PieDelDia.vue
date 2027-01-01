<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '../BotonBase.vue';
import type { PreguntaDeVenta } from '../../composables/usar-pregunta-de-venta';
import { MAXIMO_DE_VENTAS_DEL_DIA } from '../../utilidades/ventas-del-dia';

/** Las respuestas de la factura del día, una bajo otra. */
const props = defineProps<{ pregunta: PreguntaDeVenta }>();
const { delDia, abierta, ids, enviando, buscando, falta } = props.pregunta;
const { eleccion, cuadra, cargando, resumen, sueltas, ventas } = delDia;
const eligiendo = computed(() => abierta.value?.paso === 'elegirDia');
const deSuelta = computed(() => eleccion.value.startsWith('venta:') && ids.value.length === 1);
const demasiadas = computed(() => (resumen.value?.cuantas ?? 0) > MAXIMO_DE_VENTAS_DEL_DIA);
const sePuedeElegir = computed(() => ventas.value.length > 0 && !demasiadas.value);
/** Si no cuadra, lo primero es revisar cuáles van. */
const elegirPrimero = computed(() => !deSuelta.value && !!eleccion.value && !cuadra.value && !cargando.value);
const sePuede = computed(() => (deSuelta.value ? !falta.value : cuadra.value && !demasiadas.value));
const textoDeSi = computed(() => (deSuelta.value ? 'Sí, es esa venta' : 'Sí, es la factura del día'));
const conDiferencia = computed(() => delDia.suma.value !== delDia.factura.value.totalCentavos);
const responderSi = () => (deSuelta.value ? props.pregunta.si() : props.pregunta.siDelDia());
</script>

<template>
  <div class="flex w-full flex-col gap-2">
    <template v-if="eligiendo">
      <BotonBase :deshabilitado="!!delDia.falta.value" :cargando="enviando" @click="pregunta.siDelDia">
        {{ conDiferencia ? 'Registrar con diferencia' : 'Usar las elegidas' }}
      </BotonBase>
      <BotonBase variante="fantasma" :deshabilitado="enviando" @click="pregunta.volverAlDia">Volver</BotonBase>
    </template>
    <template v-else>
      <BotonBase v-if="elegirPrimero && sePuedeElegir" @click="pregunta.elegirDelDia">Elegir las ventas</BotonBase>
      <BotonBase v-else :deshabilitado="!sePuede" :cargando="enviando" @click="responderSi">{{ textoDeSi }}</BotonBase>
      <BotonBase variante="secundario" :deshabilitado="enviando" @click="pregunta.no">No, es otra venta</BotonBase>
      <p v-if="resumen?.cuantas" class="text-center text-xs text-tierra-500 dark:text-tierra-400">
        Con «No», se anotará como una venta aparte de estas {{ resumen.cuantas }}.
      </p>
      <BotonBase
        v-if="sePuedeElegir && !elegirPrimero"
        variante="secundario"
        :deshabilitado="cargando"
        @click="pregunta.elegirDelDia"
      >
        Elegir las ventas
      </BotonBase>
      <BotonBase v-if="sueltas.length" variante="fantasma" :cargando="buscando" @click="pregunta.elegirOtras">
        Elegir otras ventas
      </BotonBase>
      <BotonBase variante="fantasma" @click="pregunta.cerrar">Cancelar</BotonBase>
    </template>
  </div>
</template>
