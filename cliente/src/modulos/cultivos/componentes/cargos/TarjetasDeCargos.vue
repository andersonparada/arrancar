<script setup lang="ts">
import { Ban, TrendingDown } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { resumenDeCargo, tituloDeCargo } from '../../composables/cargos/detalles-de-cargo';
import type { CargoDeDepreciacion } from '../../servicios/cargos-de-depreciacion.api';

/** Los cargos como tarjetas (aptas para el celular), con «Anular» a quien puede y mientras sigan vigentes. */
defineProps<{
  cargos: CargoDeDepreciacion[];
  cargando: boolean;
  hayFiltros: boolean;
  /** El nombre de la localidad de un cargo. */
  localidadDe: (id: string) => string;
}>();
const emit = defineEmits<{ anular: [cargo: CargoDeDepreciacion] }>();
</script>

<template>
  <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <EstadoVacio
    v-else-if="!cargos.length"
    :icono="TrendingDown"
    :titulo="hayFiltros ? 'Ningún cargo con esos filtros' : 'Todavía no hay cargos por depreciación'"
    :descripcion="
      hayFiltros
        ? 'Quite los filtros para ver todos.'
        : 'Cuando Activos fijos cierra un mes, la depreciación de la plantación, el tractor o la bomba se carga aquí a su campaña, a un ciclo o a la bolsa común.'
    "
  />
  <ul v-else class="grid gap-3 md:grid-cols-2">
    <li v-for="cargo in cargos" :key="cargo.id">
      <TarjetaDeRegistro
        :titulo="tituloDeCargo(cargo)"
        :detalles="resumenDeCargo(cargo, localidadDe(cargo.localidadId))"
        permiso="cultivos.cargos-por-depreciacion.anular"
        :insignia="cargo.estado === 'anulado' ? 'Anulado' : undefined"
        sin-editar
      >
        <template v-if="cargo.estado === 'vigente'" #acciones-extra>
          <span v-permiso="'cultivos.cargos-por-depreciacion.anular'" class="contents">
            <BotonBase variante="fantasma" pequeno :icono="Ban" @click="emit('anular', cargo)">Anular</BotonBase>
          </span>
        </template>
      </TarjetaDeRegistro>
    </li>
  </ul>
</template>
