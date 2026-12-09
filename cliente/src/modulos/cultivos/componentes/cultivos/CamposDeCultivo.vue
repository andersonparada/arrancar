<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import {
  ayudaDeTratamiento,
  llevaTiemposDePlanta,
  OPCIONES_DE_CLASE,
  OPCIONES_DE_TRATAMIENTO_DE_SIEMBRA,
} from '../../composables/cultivos/edicion-de-cultivo';
import type { EdicionDeCultivo } from '../../composables/cultivos/edicion-de-cultivo';

/** Los campos del cultivo; los usan la ventana y el formulario en página, así se ven igual. */
defineProps<{ errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeCultivo>({ required: true });
</script>

<template>
  <div class="space-y-4">
    <CampoTexto v-model="edicion.nombre" etiqueta="Nombre" requerido :error="errores.nombre" />
    <CampoSelector
      v-model="edicion.clase"
      etiqueta="Clase"
      :opciones="opcionesDeLista(OPCIONES_DE_CLASE, false)"
      requerido
      :error="errores.clase"
    />
    <CampoTexto v-model="edicion.nombreCientifico" etiqueta="Nombre científico" :error="errores.nombreCientifico" />
    <template v-if="llevaTiemposDePlanta(edicion)">
      <CampoSelector
        v-model="edicion.tratamientoDeSiembra"
        etiqueta="Tratamiento de la siembra"
        :opciones="opcionesDeLista(OPCIONES_DE_TRATAMIENTO_DE_SIEMBRA, true)"
        :error="errores.tratamientoDeSiembra"
      />
      <p class="-mt-2 text-xs text-tierra-600 dark:text-tierra-300" aria-live="polite">
        {{ ayudaDeTratamiento(edicion.tratamientoDeSiembra) }}
      </p>
    </template>
    <CampoTexto v-model="edicion.diasDeCiclo" etiqueta="Días de ciclo" tipo="number" :error="errores.diasDeCiclo" />
    <template v-if="llevaTiemposDePlanta(edicion)">
      <CampoTexto
        v-model="edicion.mesesDeFormacion"
        etiqueta="Meses de formación"
        tipo="number"
        :error="errores.mesesDeFormacion"
      />
      <CampoTexto
        v-model="edicion.diasAPrimeraCosecha"
        etiqueta="Días a la primera cosecha"
        tipo="number"
        :error="errores.diasAPrimeraCosecha"
      />
      <CampoTexto
        v-model="edicion.vidaProductivaMeses"
        etiqueta="Vida productiva (meses)"
        tipo="number"
        :error="errores.vidaProductivaMeses"
      />
    </template>
    <CampoTexto
      v-model="edicion.unidadDeRendimiento"
      etiqueta="Unidad del rendimiento"
      :error="errores.unidadDeRendimiento"
    />
    <CampoTexto
      v-model="edicion.rendimientoEsperado"
      etiqueta="Rendimiento esperado por manzana"
      tipo="number"
      paso="any"
      :error="errores.rendimientoEsperado"
    />
    <CampoInterruptor v-model="edicion.activo" etiqueta="Activo" />
  </div>
</template>
