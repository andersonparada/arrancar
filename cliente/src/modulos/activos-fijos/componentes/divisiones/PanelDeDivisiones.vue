<script setup lang="ts">
import { Split } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { CAUSAS_DE_DIVISION, presentacionDeDivision } from '../../composables/divisiones/edicion-de-division';
import type { Division } from '../../servicios/divisiones.api';

/** Las divisiones del activo, de la más reciente a la más antigua, con el enlace al activo nuevo y cómo anularlas. */
defineProps<{ divisiones: Division[]; activoId: string }>();
const emit = defineEmits<{ anular: [division: Division] }>();

function detalles(division: Division): DetalleDeRegistro[] {
  const filas: DetalleDeRegistro[] = [
    { etiqueta: 'Origen', valor: CAUSAS_DE_DIVISION[division.causa] },
    { etiqueta: 'Fecha', valor: formatearFecha(division.fecha) },
    { etiqueta: 'Piezas', valor: `${division.cantidadSeparada} de ${division.cantidadOriginal}` },
    { etiqueta: 'Costo que pasó', valor: formatearMonto(division.costoSeparado) },
    { etiqueta: 'Motivo', valor: division.motivo, largo: true },
  ];
  if (division.estado === 'anulada')
    filas.push({ etiqueta: 'Anulada', valor: division.motivoDeAnulacion ?? '', largo: true });
  return filas;
}
</script>

<template>
  <section v-if="divisiones.length > 0" aria-labelledby="titulo-de-divisiones" class="space-y-3">
    <h2
      id="titulo-de-divisiones"
      class="flex items-center gap-2 text-sm font-semibold text-tierra-600 dark:text-tierra-300"
    >
      <Split class="size-4" aria-hidden="true" /> Divisiones de este activo
    </h2>
    <ul class="grid grid-cols-1 gap-3 md:grid-cols-2">
      <li v-for="division in divisiones" :key="division.id">
        <TarjetaDeRegistro
          :titulo="presentacionDeDivision(division, activoId).titulo"
          :detalles="detalles(division)"
          permiso="activos-fijos.divisiones.anular"
          :insignia="division.estado === 'anulada' ? 'Anulada' : undefined"
          :class="{ 'opacity-60': division.estado === 'anulada' }"
          sin-editar
        >
          <template #acciones-extra>
            <RouterLink
              v-if="presentacionDeDivision(division, activoId).activoDelEnlace"
              :to="{
                name: 'activos-fijos.activos.ficha',
                params: { activoId: presentacionDeDivision(division, activoId).activoDelEnlace },
              }"
              class="rounded-lg px-2 py-1 text-sm font-medium text-campo-700 hover:underline focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:text-campo-300"
            >
              {{ presentacionDeDivision(division, activoId).textoDelEnlace }}
            </RouterLink>
            <BotonBase
              v-if="presentacionDeDivision(division, activoId).puedeOfrecerAnular"
              v-permiso="'activos-fijos.divisiones.anular'"
              variante="fantasma"
              pequeno
              @click="emit('anular', division)"
            >
              Anular
            </BotonBase>
          </template>
        </TarjetaDeRegistro>
      </li>
    </ul>
  </section>
</template>
