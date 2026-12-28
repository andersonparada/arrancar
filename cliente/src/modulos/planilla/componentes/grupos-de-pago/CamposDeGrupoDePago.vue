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
import CamposDelDescanso from './CamposDelDescanso.vue';

/**
 * Los campos del grupo de pago; los usa la ventana. La localidad solo se ofrece si el usuario ve las localidades: sin
 * ella el grupo admite condiciones de cualquier localidad.
 */
const props = defineProps<{
  errores: Record<string, string>;
  localidades: LocalidadParaElegir[];
  puedeElegirLocalidad: boolean;
  /** Cuántos días se trabajan por semana según la empresa (5 o 6). */
  diasDeLaSemana: number;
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
    <CamposDelDescanso v-model="edicion" :errores="errores" :dias-de-la-semana="diasDeLaSemana" />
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
