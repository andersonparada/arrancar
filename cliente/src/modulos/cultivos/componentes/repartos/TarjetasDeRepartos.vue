<script setup lang="ts">
import { Ban, Split } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { resumenDeReparto, tituloDeReparto } from '../../composables/repartos/detalles-de-reparto';
import type { Reparto } from '../../servicios/repartos.api';

/** Los repartos como tarjetas (aptas para el celular), con «Anular» a quien puede y mientras sigan vigentes. */
defineProps<{
  repartos: Reparto[];
  cargando: boolean;
  hayFiltros: boolean;
  /** El nombre de la localidad de un reparto. */
  localidadDe: (id: string) => string;
}>();
const emit = defineEmits<{ anular: [reparto: Reparto] }>();
</script>

<template>
  <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <EstadoVacio
    v-else-if="!repartos.length"
    :icono="Split"
    :titulo="hayFiltros ? 'Ningún reparto con esos filtros' : 'Todavía no hay repartos'"
    :descripcion="
      hayFiltros
        ? 'Quite los filtros para ver todos.'
        : 'Los costos comunes de la finca (agua, administración, herramienta) se cargan a la bolsa común desde Asignar costos. Aquí se reparten entre los ciclos cada mes.'
    "
  />
  <ul v-else class="grid gap-3 md:grid-cols-2">
    <li v-for="reparto in repartos" :key="reparto.id">
      <TarjetaDeRegistro
        :titulo="tituloDeReparto(reparto)"
        :detalles="resumenDeReparto(reparto, localidadDe(reparto.localidadId))"
        permiso="cultivos.repartos.anular"
        :insignia="reparto.estado === 'anulado' ? 'Anulado' : undefined"
        sin-editar
      >
        <template v-if="reparto.estado === 'vigente'" #acciones-extra>
          <span v-permiso="'cultivos.repartos.anular'" class="contents">
            <BotonBase variante="fantasma" pequeno :icono="Ban" @click="emit('anular', reparto)">Anular</BotonBase>
          </span>
        </template>
      </TarjetaDeRegistro>
    </li>
  </ul>
</template>
