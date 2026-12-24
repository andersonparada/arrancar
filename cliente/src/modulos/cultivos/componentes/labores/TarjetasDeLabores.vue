<script setup lang="ts">
import { Ban, HardHat } from 'lucide-vue-next';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { esDelDia, resumenDeLabor, tituloDeLabor } from '../../composables/labores/detalles-de-labor';
import type { Labor } from '../../servicios/labores.api';

/** Las labores como tarjetas (aptas para el celular), con «Anular» a quien puede y mientras la labor siga vigente y no sea de «El día de la cuadrilla». */
defineProps<{ labores: Labor[]; cargando: boolean; hayFiltros: boolean }>();
const emit = defineEmits<{ anular: [labor: Labor] }>();
const conPlanilla = usarSesion().moduloActivo('planilla');
</script>

<template>
  <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <EstadoVacio
    v-else-if="!labores.length"
    :icono="HardHat"
    :titulo="hayFiltros ? 'Ninguna labor con esos filtros' : 'Todavía no hay labores'"
    :descripcion="
      hayFiltros
        ? 'Quite los filtros para ver todas.'
        : 'Las labores se registran desde Campo, con los jornales de cada día. Así el ciclo lleva su costo al día.'
    "
  />
  <ul v-else class="grid gap-3 md:grid-cols-2">
    <li v-for="labor in labores" :key="labor.id">
      <TarjetaDeRegistro
        :titulo="tituloDeLabor(labor)"
        :detalles="resumenDeLabor(labor, conPlanilla)"
        permiso="cultivos.labores.anular"
        :inactivo="false"
        :insignia="labor.estado === 'anulada' ? 'Anulada' : undefined"
        sin-editar
      >
        <template v-if="labor.estado === 'vigente' && !esDelDia(labor)" #acciones-extra>
          <span v-permiso="'cultivos.labores.anular'" class="contents">
            <BotonBase variante="fantasma" pequeno :icono="Ban" @click="emit('anular', labor)">Anular</BotonBase>
          </span>
        </template>
      </TarjetaDeRegistro>
    </li>
  </ul>
</template>
