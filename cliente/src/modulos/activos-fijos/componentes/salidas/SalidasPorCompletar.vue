<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { usarPorCompletar } from '../../composables/salidas/usar-por-completar';
import CamposDeSalida from './CamposDeSalida.vue';

/** La tarjeta «Falta el concepto de gasto» y su ventana. No aparece si no hay nada. */
const props = defineProps<{ completar: ReturnType<typeof usarPorCompletar> }>();
// El composable llega armado desde la página: se lee y se cambia a través de él.
const { completar } = props;
</script>

<template>
  <TarjetaBase v-if="completar.salidas.length" class="mb-4">
    <h2 class="text-sm font-semibold text-tierra-700 dark:text-tierra-200">
      Falta el concepto de gasto ({{ completar.salidas.length }})
    </h2>
    <p class="text-sm text-tierra-600 dark:text-tierra-300">Sin esto, Contabilidad no puede hacer la partida.</p>
    <ul class="mt-2 divide-y divide-tierra-200 dark:divide-tierra-700">
      <li
        v-for="salida in completar.salidas"
        :key="salida.id"
        class="flex flex-wrap items-center justify-between gap-3 py-2 text-sm"
      >
        <div class="min-w-0 wrap-break-word">
          <p class="font-medium">{{ salida.titulo }}</p>
          <p class="text-tierra-600 dark:text-tierra-300">{{ salida.detalle }} · {{ salida.falta }}</p>
        </div>
        <BotonBase
          v-permiso="salida.permiso"
          variante="secundario"
          pequeno
          :aria-label="`Completar ${salida.titulo}`"
          @click="completar.abrir(salida)"
        >
          Completar
        </BotonBase>
      </li>
    </ul>
  </TarjetaBase>

  <VentanaModal :abierta="completar.salida !== null" titulo="Completar" @cerrar="completar.cerrar">
    <form id="form-de-completar" class="space-y-4" novalidate @submit.prevent="completar.confirmar">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        {{ completar.salida?.titulo }} · {{ completar.salida?.detalle }}
      </p>
      <CamposDeSalida v-model="completar.edicion" :pedido="completar.pedido" :errores="completar.errores" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="completar.cerrar">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-completar" :cargando="completar.enviando">Completar</BotonBase>
    </template>
  </VentanaModal>
</template>
