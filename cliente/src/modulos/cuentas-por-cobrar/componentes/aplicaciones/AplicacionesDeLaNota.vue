<script setup lang="ts">
import { Undo2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { AplicacionDeNota } from '../../servicios/tipos-de-aplicaciones';

/** Lo que la nota ya rebajó de facturas; cada aplicación se puede quitar con un motivo, salvo la que se hizo sola. */
defineProps<{ aplicaciones: AplicacionDeNota[]; cargando: boolean; fallo: string | null }>();
defineEmits<{ quitar: [aplicacion: AplicacionDeNota] }>();
</script>

<template>
  <section class="space-y-3" aria-labelledby="ya-aplicado">
    <h2 id="ya-aplicado" class="font-semibold">Lo que esta nota ya rebajó</h2>
    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Buscando las aplicaciones…</p>
    <p v-else-if="fallo" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ fallo }}</p>
    <p v-else-if="aplicaciones.length === 0" class="text-sm text-tierra-600 dark:text-tierra-300">
      Todavía no rebaja ninguna factura.
    </p>
    <ul v-else class="space-y-2">
      <li
        v-for="aplicacion in aplicaciones"
        :key="aplicacion.id"
        class="flex flex-wrap items-center justify-between gap-2 rounded-xl p-3 ring-1 ring-tierra-200 dark:ring-tierra-700"
      >
        <p class="min-w-0 text-sm">
          <span class="font-medium">{{ aplicacion.abono }} → {{ aplicacion.cargo }}</span>
          <span class="text-tierra-600 dark:text-tierra-300">
            · {{ formatearMonto(aplicacion.monto) }} el {{ formatearFecha(aplicacion.fecha) }}
          </span>
          <InsigniaBase v-if="aplicacion.automatica" class="ml-2">Al registrar la nota</InsigniaBase>
        </p>
        <BotonBase
          v-if="!aplicacion.automatica"
          v-permiso="'cuentas-por-cobrar.cobros.aplicar'"
          variante="secundario"
          pequeno
          :icono="Undo2"
          @click="$emit('quitar', aplicacion)"
        >
          Quitar
        </BotonBase>
      </li>
    </ul>
  </section>
</template>
