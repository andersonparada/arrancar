<script setup lang="ts">
import { computed } from 'vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { nombreDePartida, TONOS_DE_ESTADO } from '../composables/estado-de-partida';
import type { PartidaEnLista } from '../servicios/partidas.api';
import { ESTADOS_DE_PARTIDA, TIPOS_DE_PARTIDA } from '../textos';

const props = defineProps<{ partida: PartidaEnLista }>();
const detalles = computed(() => [
  { etiqueta: 'Fecha', valor: formatearFecha(props.partida.fecha) },
  { etiqueta: 'Total', valor: formatearMonto(props.partida.total) },
  { etiqueta: 'Tipo', valor: TIPOS_DE_PARTIDA[props.partida.tipo] },
  { etiqueta: 'Glosa', valor: props.partida.glosa, largo: true },
]);
</script>

<template>
  <TarjetaDeRegistro
    :titulo="nombreDePartida(partida)"
    :detalles="detalles"
    permiso="contabilidad.partidas.ver"
    :destino="{ name: 'contabilidad.partidas.ficha', params: { partidaId: partida.id } }"
  >
    <template #destacado>
      <InsigniaBase :tono="TONOS_DE_ESTADO[partida.estado]" class="mt-1">{{
        ESTADOS_DE_PARTIDA[partida.estado]
      }}</InsigniaBase>
    </template>
  </TarjetaDeRegistro>
</template>
