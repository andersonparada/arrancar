<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { ClipboardCheck, HandCoins, Lock } from 'lucide-vue-next';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { TIPOS_DE_MOVIMIENTO } from '../composables/edicion-de-movimiento';
import type { Arqueo, TipoManual } from '../servicios/tipos-de-caja';

/**
 * Lo que se hace con un turno abierto. Cada botón se ve solo con su permiso; si ya hay un arqueo de cierre vigente,
 * cerrar no pide contar otra vez.
 */
defineProps<{ turnoId: string; cierreHecho: Arqueo | null; cerrando: boolean; sinCatalogos?: boolean }>();
const sesion = usarSesion();
const conCartera = computed(() => sesion.config('cuentas-por-cobrar.funciones.cartera', false));
const emit = defineEmits<{
  movimiento: [tipo: TipoManual];
  arqueo: [];
  contarYCerrar: [];
  cerrar: [];
}>();
</script>

<template>
  <div class="space-y-4">
    <span v-if="conCartera" v-permiso="'cuentas-por-cobrar.pagos.recibir'" class="block">
      <RouterLink
        :to="{ name: 'cuentas-por-cobrar.cobro-en-caja', query: { turnoId } }"
        class="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-campo-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-campo-800 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none sm:w-auto dark:bg-campo-600"
      >
        <HandCoins class="size-4" aria-hidden="true" />
        Recibir el pago de un cliente
      </RouterLink>
    </span>
    <section aria-labelledby="titulo-de-movimientos" class="space-y-2">
      <h2 id="titulo-de-movimientos" class="text-sm font-semibold text-tierra-600 dark:text-tierra-300">
        Registrar un movimiento de dinero
      </h2>
      <p v-if="sinCatalogos" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">
        Los medios de pago y conceptos de caja no están disponibles todavía, así que por ahora no se pueden registrar
        movimientos. El arqueo y el cierre sí funcionan.
      </p>
      <div v-else class="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <span v-for="tipo in TIPOS_DE_MOVIMIENTO" :key="tipo.tipo" v-permiso="tipo.permiso" class="contents">
          <BotonBase variante="secundario" :title="tipo.resumen" @click="emit('movimiento', tipo.tipo)">
            {{ tipo.titulo }}
          </BotonBase>
        </span>
      </div>
    </section>
    <section aria-labelledby="titulo-de-cierre" class="space-y-2">
      <h2 id="titulo-de-cierre" class="text-sm font-semibold text-tierra-600 dark:text-tierra-300">Arqueo y cierre</h2>
      <div class="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <span v-permiso="'cuentas-por-cobrar.arqueos.crear'" class="contents">
          <BotonBase variante="secundario" :icono="ClipboardCheck" @click="emit('arqueo')">Hacer un arqueo</BotonBase>
        </span>
        <span v-permiso="'cuentas-por-cobrar.turnos.cerrar'" class="contents">
          <BotonBase v-if="cierreHecho" :icono="Lock" :cargando="cerrando" @click="emit('cerrar')">
            Cerrar el turno
          </BotonBase>
          <BotonBase v-else :icono="Lock" @click="emit('contarYCerrar')">Contar y cerrar el turno</BotonBase>
        </span>
      </div>
      <p v-if="cierreHecho" class="text-sm text-tierra-600 dark:text-tierra-300">
        El conteo de cierre ya está hecho. Si se equivocó al contar, anule ese arqueo (abajo) y cuente otra vez.
      </p>
    </section>
  </div>
</template>
