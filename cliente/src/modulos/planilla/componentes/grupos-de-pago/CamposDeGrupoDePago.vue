<script setup lang="ts">
import { computed } from 'vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import { OPCIONES_DE_PERIODICIDAD } from '../../composables/grupos-de-pago/edicion-de-grupo-de-pago';
import type { EdicionDeGrupoDePago } from '../../composables/grupos-de-pago/edicion-de-grupo-de-pago';
import { opcionesActivas } from '../../composables/trabajadores/referencias-de-trabajadores';
import type { LocalidadParaElegir } from '../../servicios/referencias-de-planilla.api';

/**
 * Los campos del grupo de pago; los usa la ventana. La localidad solo se ofrece si el usuario ve las localidades: sin
 * ella el grupo admite condiciones de cualquier localidad.
 */
const props = defineProps<{
  errores: Record<string, string>;
  localidades: LocalidadParaElegir[];
  puedeElegirLocalidad: boolean;
}>();
const edicion = defineModel<EdicionDeGrupoDePago>({ required: true });

const opcionesDeLocalidad = computed(() => [
  { valor: null, texto: 'Todas (sin restricción)' },
  ...opcionesActivas(props.localidades, edicion.value.localidadId).slice(1),
]);
</script>

<template>
  <div class="space-y-4">
    <CampoTexto v-model="edicion.codigo" etiqueta="Código" requerido sin-correccion :error="errores.codigo" />
    <CampoTexto v-model="edicion.nombre" etiqueta="Nombre" requerido :error="errores.nombre" />
    <CampoSelector
      v-model="edicion.periodicidad"
      etiqueta="Cada cuánto se paga"
      :opciones="opcionesDeLista(OPCIONES_DE_PERIODICIDAD, false)"
      requerido
      :error="errores.periodicidad"
    />
    <CampoTexto
      v-model="edicion.fechaAncla"
      etiqueta="Fecha ancla (inicio de un período)"
      tipo="date"
      requerido
      ayuda="De ella salen los períodos semanales y catorcenales y el día en que empieza la semana de trabajo."
      :error="errores.fechaAncla"
    />
    <CampoSelector
      v-if="puedeElegirLocalidad"
      v-model="edicion.localidadId"
      etiqueta="Solo para la localidad"
      :opciones="opcionesDeLocalidad"
      :error="errores.localidadId"
    />
    <p v-if="puedeElegirLocalidad" class="-mt-2 text-xs text-tierra-600 dark:text-tierra-300">
      Si elige una, el grupo solo admite condiciones de esa localidad.
    </p>
    <CampoInterruptor v-model="edicion.activo" etiqueta="Activo" />
  </div>
</template>
