<script setup lang="ts">
import { CircleAlert, TriangleAlert } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { enlaceDePendientesDeFactura } from '../composables/enlace-de-pendientes-de-factura';
import type { ClaveDePeriodo, Hallazgo } from '../servicios/periodos.api';
import { hallazgosOrdenados } from '../composables/logica-de-cierre';

/** Lo que encontró la revisión: lo que pide un motivo para cerrar (rojo) y los avisos (ámbar), con texto además del color. */
const props = defineProps<{
  hallazgos: Hallazgo[];
  /** El mes revisado; el cierre del ejercicio no lo manda. */
  periodo?: ClaveDePeriodo;
}>();
const sesion = usarSesion();
const enlaceAlReporte = ({ codigo }: Hallazgo) =>
  props.periodo
    ? enlaceDePendientesDeFactura(codigo, props.periodo, {
        puede: (permiso) => sesion.puede(permiso),
        moduloActivo: (clave) => sesion.moduloActivo(clave),
      })
    : null;
/** `extra` suma bajo cada hallazgo lo que la pantalla tenga para arreglarlo. */
defineSlots<{ extra?(props: { hallazgo: Hallazgo }): unknown }>();
</script>

<template>
  <ul class="space-y-2" aria-label="Hallazgos de la revisión">
    <li
      v-for="hallazgo in hallazgosOrdenados(hallazgos)"
      :key="`${hallazgo.codigo}-${hallazgo.mensaje}`"
      class="flex gap-2 rounded-lg border p-3 text-sm"
      :class="
        hallazgo.nivel === 'pide_motivo'
          ? 'border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-200'
          : 'border-trigo-500/50 bg-trigo-300/20 text-tierra-900 dark:border-trigo-500/40 dark:bg-trigo-500/10 dark:text-tierra-100'
      "
    >
      <component
        :is="hallazgo.nivel === 'pide_motivo' ? CircleAlert : TriangleAlert"
        class="mt-0.5 size-4 shrink-0"
        aria-hidden="true"
      />
      <div class="min-w-0 font-medium wrap-break-word">
        <span class="font-semibold">{{
          hallazgo.nivel === 'pide_motivo' ? 'Pide motivo para cerrar: ' : 'Aviso: '
        }}</span>
        {{ hallazgo.mensaje }}
        <RouterLink
          v-if="hallazgo.codigo === 'hechos_sin_partida'"
          v-permiso="'contabilidad.reportes.ver'"
          :to="{ name: 'contabilidad.reportes.hechos' }"
          class="block underline"
        >
          Ir a «Hechos sin partida»
        </RouterLink>
        <RouterLink v-if="enlaceAlReporte(hallazgo)" :to="enlaceAlReporte(hallazgo)!" class="block underline">
          Ir a «Ventas pendientes de factura»
        </RouterLink>
        <slot name="extra" :hallazgo="hallazgo" />
      </div>
    </li>
  </ul>
</template>
