<script setup lang="ts">
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { queHayQueHacer, tituloDePendiente } from '../../composables/dias-pendientes/textos-de-pendientes';
import type { PorAtender } from '../../servicios/dias-de-cuadrilla.tipos';

/** Lo que falta completar o atender, cada uno con su enlace y su acción. */
defineProps<{ pendientes: PorAtender[] }>();
defineEmits<{ atender: [pendiente: PorAtender]; sinTrabajo: [pendiente: PorAtender] }>();
const { puede } = usarSesion();
// Atender mueve importes: pide, además de editar el día, ver montos.
const oficina = puede('planilla.dias-de-cuadrilla.editar') && puede('planilla.montos.ver');
const abreDias = puede('planilla.dias-de-cuadrilla.crear');
</script>

<template>
  <ul class="space-y-3">
    <li
      v-for="pendiente in pendientes"
      :key="`${pendiente.asistenciaId}-${pendiente.tipo}-${pendiente.revisionId}`"
      class="text-sm"
    >
      <p class="font-medium">{{ tituloDePendiente(pendiente) }}</p>
      <p>{{ queHayQueHacer(pendiente) }}.</p>
      <div class="flex flex-wrap items-center gap-3">
        <RouterLink v-if="abreDias" :to="{ name: 'planilla.dia', query: { dia: pendiente.diaId } }" class="underline">
          Abrir el día
        </RouterLink>
        <RouterLink
          v-if="pendiente.tipo === 'sin_jornal' && puede('planilla.trabajadores.ver')"
          :to="{ name: 'planilla.trabajadores.ficha', params: { trabajadorId: pendiente.trabajadorId } }"
          class="underline"
        >
          Ver su ficha
        </RouterLink>
        <BotonBase
          v-if="oficina && pendiente.tipo === 'por_revisar'"
          variante="secundario"
          pequeno
          @click="$emit('atender', pendiente)"
        >
          Atender
        </BotonBase>
        <BotonBase
          v-if="oficina && pendiente.tipo === 'sin_labor'"
          variante="secundario"
          pequeno
          @click="$emit('sinTrabajo', pendiente)"
        >
          No se le dio trabajo
        </BotonBase>
      </div>
    </li>
  </ul>
</template>
