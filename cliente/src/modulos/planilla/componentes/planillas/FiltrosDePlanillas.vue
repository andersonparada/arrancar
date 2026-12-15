<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import type { GrupoDePago } from '../../servicios/grupos-de-pago.api';
import type { EstadoDePlanilla } from '../../servicios/planillas.api';
import { NOMBRES_DE_ESTADO_DE_PLANILLA } from '../../composables/planillas/edicion-de-planilla';
import type { FiltrosDePlanillas } from '../../composables/planillas/filtros-de-planillas';

/** Ver las planillas de un grupo, de un estado o de un año. Los grupos y los estados van por nombre. */
const filtros = defineModel<FiltrosDePlanillas>({ required: true });
const props = defineProps<{ grupos: GrupoDePago[]; anios: number[] }>();

const opcionesDeGrupo = computed(() => [
  { valor: null, texto: 'Todos los grupos' },
  ...[...props.grupos]
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    .map((g) => ({ valor: g.id as string | null, texto: g.nombre })),
]);
const estados = (Object.entries(NOMBRES_DE_ESTADO_DE_PLANILLA) as [EstadoDePlanilla, string][])
  .map(([valor, texto]) => ({ valor: valor as EstadoDePlanilla | null, texto }))
  .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));
const opcionesDeEstado = [{ valor: null as EstadoDePlanilla | null, texto: 'Todos los estados' }, ...estados];
const opcionesDeAnio = computed(() => [
  { valor: null, texto: 'Todos los años' },
  ...props.anios.map((anio) => ({ valor: anio as number | null, texto: String(anio) })),
]);
</script>

<template>
  <div class="mb-4 grid gap-3 sm:grid-cols-3" role="search">
    <CampoSelector v-model="filtros.grupoDePagoId" etiqueta="Grupo de pago" :opciones="opcionesDeGrupo" />
    <CampoSelector v-model="filtros.estado" etiqueta="Estado" :opciones="opcionesDeEstado" />
    <CampoSelector v-model="filtros.anio" etiqueta="Año" :opciones="opcionesDeAnio" />
  </div>
</template>
