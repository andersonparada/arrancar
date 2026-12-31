<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  conInteres,
  faltasDeLaNota,
  NOMBRE_DE_LA_NOTA,
  notaNueva,
} from '../../composables/notas-de-venta/nota-de-venta';
import type { NotaPedida, NotasDeLaVenta } from '../../servicios/notas-de-venta.api';

/** Cobrar de más (nota de débito) o rebajar sin devolver, sobre la factura certificada. */
const props = defineProps<{
  abierta: boolean;
  datos: NotasDeLaVenta;
  enviando: boolean;
  errores: Record<string, string>;
}>();
const emit = defineEmits<{ pedir: [nota: NotaPedida]; cerrar: [] }>();

const nota = ref(notaNueva(props.datos));
const intentado = ref(false);
watch(
  () => props.abierta,
  (abierta) => {
    if (!abierta) return;
    nota.value = notaNueva(props.datos);
    intentado.value = false;
  },
);
const faltas = computed(() => (intentado.value ? faltasDeLaNota(nota.value, props.datos) : {}));
const clases = computed(() => [
  { valor: 'debito' as const, texto: 'Cobrar de más (nota de débito)' },
  {
    valor: 'rebaja' as const,
    texto: `Rebajar sin devolver (${NOMBRE_DE_LA_NOTA[props.datos.tipoDeRebaja].toLowerCase()})`,
  },
]);
const conceptos = computed(() => props.datos.conceptos.map((c) => ({ valor: c.id, texto: c.nombre })));
const lineas = computed(() => props.datos.lineasPorElegir.map((l) => ({ valor: l.id, texto: l.nombre })));
const interes = computed({
  get: () => nota.value.interes,
  set: (si: boolean) => (nota.value = conInteres(nota.value, si, props.datos.interesPendiente)),
});
watch(
  () => nota.value.clase,
  (clase) => {
    if (clase === 'rebaja') nota.value.interes = false;
  },
);

function pedir(): void {
  intentado.value = true;
  if (Object.keys(faltasDeLaNota(nota.value, props.datos)).length > 0) return;
  emit('pedir', { ...nota.value, motivo: nota.value.motivo.trim() });
}
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Nota de débito o rebaja" @cerrar="emit('cerrar')">
    <form id="formulario-de-nota" class="space-y-4" novalidate @submit.prevent="pedir">
      <CampoSelector v-model="nota.clase" etiqueta="Qué necesita" :opciones="clases" requerido />
      <CampoInterruptor
        v-if="datos.interesPendiente && nota.clase === 'debito'"
        v-model="interes"
        :etiqueta="`Cobrar el interés por mora (pendiente ${formatearMonto(datos.interesPendiente)})`"
      />
      <CampoSelector
        v-if="lineas.length && !nota.interes"
        v-model="nota.lineaId"
        etiqueta="Línea de la factura que corrige"
        ayuda="La factura tiene líneas con distinto IVA: la nota lleva el de la que elija."
        :opciones="lineas"
        :error="faltas.lineaId ?? errores.lineaId"
        requerido
      />
      <CampoTexto
        v-model="nota.monto"
        etiqueta="Monto, con IVA incluido"
        modo-de-entrada="decimal"
        :error="faltas.monto ?? errores.monto"
        requerido
      />
      <CampoSelector
        v-model="nota.conceptoDeIngresoId"
        etiqueta="Concepto de ingreso"
        :opciones="conceptos"
        :error="faltas.conceptoDeIngresoId ?? errores.conceptoDeIngresoId"
        requerido
      />
      <CampoTexto
        v-model="nota.motivo"
        etiqueta="Motivo"
        ayuda="Sale en la nota."
        :error="faltas.motivo ?? errores.motivo"
        :longitud-maxima="200"
        requerido
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="formulario-de-nota" :cargando="enviando">Revisar la nota</BotonBase>
    </template>
  </VentanaModal>
</template>
