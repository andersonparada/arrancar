<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { fechaDeHoy } from '../../composables/cifras/fecha-de-hoy';
import type { GrupoDePago } from '../../servicios/grupos-de-pago.api';
import type { LocalidadParaElegir } from '../../servicios/referencias-de-planilla.api';

/** El día, el grupo de pago y, si la empresa tiene varias fincas, la localidad: lo que decide quiénes salen en la lista. */
const props = defineProps<{ grupos: GrupoDePago[]; localidades: LocalidadParaElegir[] }>();
const fecha = defineModel<string>('fecha', { required: true });
const grupo = defineModel<string | null>('grupo', { required: true });
const localidad = defineModel<string | null>('localidad', { required: true });

const opcionesDeGrupo = computed(() =>
  props.grupos
    .filter((g) => g.activo)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    .map((g) => ({ valor: g.id as string | null, texto: g.nombre })),
);
const opcionesDeLocalidad = computed(() => [
  { valor: null as string | null, texto: 'Todas las localidades' },
  ...props.localidades
    .filter((l) => l.activo)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    .map((l) => ({ valor: l.id as string | null, texto: l.nombre })),
]);
</script>

<template>
  <div class="grid gap-3 sm:grid-cols-3">
    <CampoTexto v-model="fecha" etiqueta="Día" tipo="date" :maximo="fechaDeHoy()" requerido />
    <CampoSelector v-model="grupo" etiqueta="Grupo de pago" :opciones="opcionesDeGrupo" texto-vacio="Elija un grupo" />
    <CampoSelector
      v-if="localidades.length > 1"
      v-model="localidad"
      etiqueta="Localidad"
      :opciones="opcionesDeLocalidad"
    />
  </div>
</template>
