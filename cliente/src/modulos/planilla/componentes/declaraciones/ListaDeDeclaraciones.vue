<script setup lang="ts">
import { FileText } from 'lucide-vue-next';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import {
  detallesDeLaTarjetaDeDeclaracion,
  tituloDeLaDeclaracion,
} from '../../composables/declaraciones/detalles-de-declaracion';
import { NOMBRES_DE_ESTADO_DE_DECLARACION } from '../../composables/declaraciones/textos-de-declaraciones';
import type { Declaracion } from '../../servicios/declaraciones.tipos';

/** Las declaraciones del IGSS, la de cada mes; cada tarjeta lleva a su ficha. */
defineProps<{ declaraciones: Declaracion[]; puedePreparar: boolean }>();
</script>

<template>
  <EstadoVacio
    v-if="!declaraciones.length"
    :icono="FileText"
    titulo="Todavía no hay declaraciones"
    :descripcion="
      puedePreparar
        ? 'Elija el mes de arriba y prepárelo. Se declara el mes ya terminado, con las planillas aprobadas.'
        : 'Aquí aparecerán las declaraciones de la empresa cuando se preparen.'
    "
  />
  <ul v-else class="grid gap-3 md:grid-cols-2">
    <li v-for="declaracion in declaraciones" :key="declaracion.id">
      <TarjetaDeRegistro
        :titulo="tituloDeLaDeclaracion(declaracion.mes)"
        :detalles="detallesDeLaTarjetaDeDeclaracion(declaracion)"
        permiso="planilla.declaraciones.ver"
        :insignia="NOMBRES_DE_ESTADO_DE_DECLARACION[declaracion.estado]"
        :destino="{ name: 'planilla.declaraciones.ficha', params: { declaracionId: declaracion.id } }"
      />
    </li>
  </ul>
</template>
