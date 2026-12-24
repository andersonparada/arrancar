<script setup lang="ts">
import { computed } from 'vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import { formatearFecha, formatearFechaHora, formatearMonto, formatearTexto } from '@/modulos/core/utilidades/formato';
import { periodoDePartida } from '../composables/estado-de-partida';
import { respaldoDeLaPartida } from '../composables/respaldo-de-partida';
import type { Partida } from '../servicios/partidas.api';
import { ESTADOS_DE_PARTIDA, TIPOS_DE_PARTIDA } from '../textos';

const props = defineProps<{ partida: Partida }>();

/** Solo se muestran los datos que la partida tiene: una anulada suma el motivo, una aprobada, cuándo. */
const detalles = computed(() => {
  const p = props.partida;
  const base = [
    { etiqueta: 'Estado', valor: ESTADOS_DE_PARTIDA[p.estado] },
    { etiqueta: 'Tipo', valor: TIPOS_DE_PARTIDA[p.tipo] },
    { etiqueta: 'Fecha', valor: formatearFecha(p.fecha) },
    { etiqueta: 'Período', valor: periodoDePartida(p) },
    { etiqueta: 'Total', valor: formatearMonto(p.total) },
    { etiqueta: 'Documento de respaldo', valor: respaldoDeLaPartida(p) },
    { etiqueta: 'Glosa', valor: p.glosa },
  ];
  if (p.aprobadaEn) base.push({ etiqueta: 'Aprobada', valor: formatearFechaHora(p.aprobadaEn) });
  if (p.anuladaEn) {
    base.push({ etiqueta: 'Anulada', valor: formatearFechaHora(p.anuladaEn) });
    base.push({ etiqueta: 'Motivo de la anulación', valor: formatearTexto(p.motivoDeAnulacion) });
  }
  return base;
});
</script>

<template>
  <DatosDelRegistro :detalles="detalles" />
</template>
