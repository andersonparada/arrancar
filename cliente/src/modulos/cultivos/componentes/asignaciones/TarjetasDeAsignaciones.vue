<script setup lang="ts">
import { Ban, Inbox } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import {
  comoSeEmpiezaAAsignar,
  numeroDeAsignacion,
  resumenDeAsignacion,
} from '../../composables/asignaciones/detalles-de-asignacion';
import type { Asignacion } from '../../servicios/asignaciones.api';

/** Las asignaciones como tarjetas (aptas para el celular), con «Anular» a quien puede y mientras sigan vigentes. */
defineProps<{ asignaciones: Asignacion[]; cargando: boolean; hayFiltros: boolean }>();
const { moduloActivo } = usarSesion();
const emit = defineEmits<{ anular: [asignacion: Asignacion] }>();
</script>

<template>
  <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <EstadoVacio
    v-else-if="!asignaciones.length"
    :icono="Inbox"
    :titulo="hayFiltros ? 'Ninguna asignación con esos filtros' : 'Todavía no hay asignaciones'"
    :descripcion="hayFiltros ? 'Quite los filtros para ver todas.' : comoSeEmpiezaAAsignar(moduloActivo)"
  />
  <ul v-else class="grid gap-3 md:grid-cols-2">
    <li v-for="asignacion in asignaciones" :key="asignacion.id">
      <TarjetaDeRegistro
        :titulo="`Asignación ${numeroDeAsignacion(asignacion)}`"
        :detalles="resumenDeAsignacion(asignacion)"
        permiso="cultivos.asignaciones.anular"
        :insignia="asignacion.estado === 'anulada' ? 'Anulada' : undefined"
        sin-editar
      >
        <template v-if="asignacion.estado === 'vigente'" #acciones-extra>
          <span v-permiso="'cultivos.asignaciones.anular'" class="contents">
            <BotonBase variante="fantasma" pequeno :icono="Ban" @click="emit('anular', asignacion)">Anular</BotonBase>
          </span>
        </template>
      </TarjetaDeRegistro>
    </li>
  </ul>
</template>
