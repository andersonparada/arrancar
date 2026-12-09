<script setup lang="ts">
import { RouterLink } from 'vue-router';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFechaHora } from '@/modulos/core/utilidades/formato';
import {
  textoDeAccion,
  textoDePruebas,
  textoDeUso,
} from '../../composables/plantillas-de-cheque/historia-de-plantillas';
import type { ResumenDeVersionConUso } from '../../servicios/tipos-de-plantillas-de-soporte';

/** Una versión de la historia de una base: qué se hizo, cuándo, con qué motivo y cuánto se usa. Es texto: el motivo nunca se interpreta como HTML. */
const props = defineProps<{ version: ResumenDeVersionConUso; vigente: boolean }>();
const prueba = () => ({
  name: 'plataforma-plantillas-de-cheque.prueba',
  params: { clave: props.version.clave, numero: props.version.numero },
});
</script>

<template>
  <TarjetaBase class="space-y-2">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <p class="font-semibold">Versión {{ version.numero }}: {{ textoDeAccion(version.accion) }}</p>
      <div class="flex items-center gap-2">
        <InsigniaBase v-if="vigente" tono="campo">Vigente</InsigniaBase>
        <InsigniaBase v-if="!version.activa" tono="rojo">Inactiva</InsigniaBase>
      </div>
    </div>
    <p class="text-xs text-tierra-500">{{ formatearFechaHora(version.creadaEn) }}</p>
    <p class="text-sm">{{ version.nombre }}</p>
    <p v-if="version.motivo" class="text-sm text-tierra-600 dark:text-tierra-300">Motivo: {{ version.motivo }}</p>
    <p class="text-sm">{{ textoDeUso(version.uso) }}. {{ textoDePruebas(version.uso) }}.</p>
    <RouterLink
      :to="prueba()"
      class="inline-flex items-center rounded-lg py-1 text-sm font-medium text-campo-700 hover:underline dark:text-campo-400"
    >
      Hoja de prueba
    </RouterLink>
  </TarjetaBase>
</template>
