<script setup lang="ts">
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';

/**
 * Un subproducto a veces sale semanas después de la cosecha principal, con el ciclo ya cerrado. Con la
 * configuración `rechazar` no entra como cosecha: se dice qué caminos hay y se ofrecen los enlaces. Nunca lleva a la
 * entrada manual de Inventarios (el costo 0 a mano es solo para la donación recibida; respuesta del 2026-12-15). Reabrir
 * el ciclo es el segundo camino: dentro de la ficha del ciclo (`enFicha`) es un botón que emite `reabrir`; fuera de ella
 * es un enlace a la lista de ciclos, donde se busca el cerrado.
 */
defineProps<{
  alerta?: boolean;
  enFicha?: boolean;
  /** Los subproductos del cultivo por su nombre, si se sabe de qué ciclo se habla. */
  cuales?: string;
}>();
const emit = defineEmits<{ reabrir: [] }>();
const ESTILO_DE_ENLACE =
  'rounded font-medium underline focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none';
</script>

<template>
  <section
    class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
    :role="alerta ? 'alert' : 'region'"
    aria-label="Subproducto con el ciclo ya cerrado"
  >
    <h3 class="font-medium">¿Salió {{ cuales ?? 'un subproducto' }} después del cierre?</h3>
    <p class="mt-1">
      Un ciclo cerrado ya repartió su costo, así que un subproducto que sale después no se registra como cosecha. Tiene
      dos caminos:
    </p>
    <ol class="mt-2 list-decimal space-y-2 pl-5">
      <li>
        <strong>Véndalo directo como otro ingreso</strong>, sin pasarlo por la bodega. Esa venta lleva IVA según el
        régimen de su empresa y va gravada con ISR.
        <RouterLink
          v-permiso="'cuentas-por-cobrar.ventas.crear'"
          :to="{ name: 'cuentas-por-cobrar.mostrador' }"
          class="mt-1 block"
          :class="ESTILO_DE_ENLACE"
        >
          Ir a Ventas
        </RouterLink>
      </li>
      <li>
        <strong>Reabra el ciclo</strong>, anote el subproducto como una cosecha más y ciérrelo de nuevo. Entra entonces
        al costo del ciclo.
        <span v-permiso="'cultivos.ciclos.reabrir'" class="mt-1 block">
          <BotonBase v-if="enFicha" variante="secundario" pequeno @click="emit('reabrir')"
            >Reabrir este ciclo</BotonBase
          >
          <RouterLink v-else :to="{ name: 'cultivos.ciclos' }" :class="ESTILO_DE_ENLACE">
            Ir a Ciclos y filtrar por estado «Cerrado»
          </RouterLink>
        </span>
      </li>
    </ol>
    <p class="mt-3 font-medium">No la registre como donación recibida en Inventarios.</p>
    <p class="mt-2">
      Si este subproducto sale seguido, su contador o administrador puede activar en la configuración de Cultivos que
      entre a la bodega a costo cero.
      <RouterLink
        v-permiso="'configuracion.ver'"
        :to="{ name: 'configuracion' }"
        class="mt-1 block"
        :class="ESTILO_DE_ENLACE"
      >
        Ir a la configuración
      </RouterLink>
    </p>
  </section>
</template>
