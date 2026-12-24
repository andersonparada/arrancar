<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { escribirEnTarjeta, type TarjetaEnEdicion } from '../../composables/dia/edicion-del-dia';
import * as lugar from '../../composables/dia/lugar-del-dia';
import type { FormaDeLaPantalla, SiembraParaLabores } from '../../servicios/dias-de-cuadrilla.tipos';
import OpcionesEnFichas from './OpcionesEnFichas.vue';

/**
 * Dónde se hizo la labor: la siembra y su lote cuando la labor se anota en siembras; si no, un texto opcional. Con una
 * sola siembra ya viene elegida.
 */
const props = defineProps<{ tarjeta: TarjetaEnEdicion; forma: FormaDeLaPantalla; siembras: SiembraParaLabores[] }>();
const GENERAL = 'general';
const TODA = 'toda';
const enSiembra = computed(() => Boolean(props.forma.enSiembra) && props.siembras.length > 0);
const siembra = computed({
  get: () => (props.tarjeta.faltaElLugar ? undefined : (props.tarjeta.lugar?.cicloId ?? GENERAL)),
  set: (valor) => lugar.elegirSiembra(props.tarjeta, !valor || valor === GENERAL ? null : valor),
});
const lote = computed({
  get: () => (props.tarjeta.lugar?.lugares.length ? props.tarjeta.lugar.lugares[0]!.id : TODA),
  set: (valor) => lugar.elegirLote(props.tarjeta, !valor || valor === TODA ? null : valor),
});
const opcionesDeSiembra = computed(() => [
  ...lugar.opcionesDeSiembra(props.siembras).map((s) => ({ valor: s.cicloId, texto: s.nombre })),
  { valor: GENERAL, texto: 'Trabajo general' },
]);
/** Al corregir, la siembra guardada puede haberse cerrado: se dice cuál era, porque ninguna ficha la marca. */
const cerrada = computed(
  () => props.tarjeta.lugar && !props.siembras.some((s) => s.cicloId === props.tarjeta.lugar?.cicloId),
);
const lotes = computed(() => lugar.lotesDe(props.tarjeta.lugar, props.siembras));
const opcionesDeLote = computed(() => [
  { valor: TODA, texto: 'Toda la siembra' },
  ...lotes.value.map((l) => ({ valor: l.id, texto: l.nombre })),
]);
const donde = computed({
  get: () => props.tarjeta.dondeTexto,
  set: (valor: string | number | null) => escribirEnTarjeta(props.tarjeta, { dondeTexto: String(valor ?? '') }),
});
</script>

<template>
  <div class="space-y-3">
    <template v-if="enSiembra">
      <p v-if="cerrada" class="text-sm">
        Se hizo en: {{ lugar.textoDelLugar(tarjeta, siembras) }} (ya no está abierta).
      </p>
      <OpcionesEnFichas v-model="siembra" titulo="¿En qué siembra?" :opciones="opcionesDeSiembra" />
      <OpcionesEnFichas v-if="lotes.length > 1" v-model="lote" titulo="¿En qué lote?" :opciones="opcionesDeLote" />
    </template>
    <div v-else-if="tarjeta.lugar" class="flex flex-wrap items-center justify-between gap-2 text-sm">
      <p>Se hizo en: {{ lugar.textoDelLugar(tarjeta, siembras) }}</p>
      <BotonBase variante="fantasma" pequeno @click="lugar.elegirSiembra(tarjeta, null)">
        Dejar como trabajo general
      </BotonBase>
    </div>
    <CampoTexto
      v-if="!tarjeta.lugar && !tarjeta.faltaElLugar"
      v-model="donde"
      etiqueta="¿Dónde? (opcional)"
      :longitud-maxima="120"
    />
  </div>
</template>
