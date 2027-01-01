<script setup lang="ts">
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDeReceta } from '../../composables/recetas/edicion-de-receta';

/** Sueldos, gas, cuánto dura y cómo se prepara. */
const edicion = defineModel<EdicionDeReceta>({ required: true });
const cambiar = (datos: Partial<EdicionDeReceta>): void => void (edicion.value = { ...edicion.value, ...datos });
const sesion = usarSesion();
const entranAlCosto = sesion.config('produccion.costos.incluir_mano_de_obra', false);
</script>

<template>
  <div class="space-y-4">
    <p v-if="!entranAlCosto" v-permiso="'produccion.costos.ver'" class="text-sm text-tierra-600 dark:text-tierra-300">
      En esta empresa los sueldos y el gas no se suman al costo de lo que se hace aquí, por eso no se piden. Para
      sumarlos, quien administra el sistema tiene que activarlo.
    </p>
    <div v-else v-permiso="'produccion.costos.ver'" class="space-y-4">
      <CampoTexto
        :model-value="edicion.manoDeObra"
        etiqueta="Sueldos de una vez (opcional)"
        ayuda="Incluya sueldo, IGSS patronal y prestaciones."
        modo-de-entrada="decimal"
        @update:model-value="cambiar({ manoDeObra: $event ?? '' })"
      />
      <CampoTexto
        :model-value="edicion.gastosIndirectos"
        etiqueta="Gas, luz y otros gastos de una vez (opcional)"
        modo-de-entrada="decimal"
        @update:model-value="cambiar({ gastosIndirectos: $event ?? '' })"
      />
    </div>
    <CampoTexto
      v-if="edicion.rinde !== 'varios'"
      :model-value="edicion.diasDeVida"
      etiqueta="¿Cuántos días dura? (opcional)"
      ayuda="Sirve para poner la fecha de vencimiento sola."
      modo-de-entrada="numeric"
      @update:model-value="cambiar({ diasDeVida: ($event ?? '').replace(/\D/g, '') })"
    />
    <CampoTexto
      :model-value="edicion.preparacion"
      etiqueta="Cómo se prepara (opcional)"
      ayuda="Aquí va también lo que no se inventaría, como el agua."
      multilinea
      :longitud-maxima="4000"
      @update:model-value="cambiar({ preparacion: $event ?? '' })"
    />
  </div>
</template>
