<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DetallePlegable from '@/modulos/core/componentes/DetallePlegable.vue';
import { formatearMes, formatearMonto } from '@/modulos/core/utilidades/formato';
import { notaDePlazo } from '../../composables/dinero/marca';
import { sumar } from '../../composables/dinero/respuesta';
import type { AccionDeMarca, PendienteDeDinero } from '../../servicios/dinero.api';

/** «¿Todavía lo va a gastar?» o «¿Todavía lo espera?»: se responde uno por uno o se quita todo. */
const props = defineProps<{
  pendientes: (PendienteDeDinero & { clave: string })[];
  esIngreso: boolean;
  hoy: string;
  trabajando: boolean;
}>();
const emit = defineEmits<{
  siTodavia: [pendiente: PendienteDeDinero];
  marcar: [pendiente: PendienteDeDinero, accion: AccionDeMarca];
  quitarTodos: [montos: string[]];
}>();
const total = () => sumar(props.pendientes.map((p) => p.monto));
</script>

<template>
  <DetallePlegable
    v-if="pendientes.length"
    :abrir="pendientes.length <= 3"
    class="rounded-2xl bg-white p-4 ring-1 ring-trigo-500 print:hidden dark:bg-tierra-800/60"
  >
    <summary class="cursor-pointer font-semibold">
      {{ esIngreso ? '¿Todavía lo espera?' : '¿Todavía lo va a gastar?' }} ({{ pendientes.length }} ·
      {{ formatearMonto(total()) }})
    </summary>
    <p class="mt-1 text-sm">
      {{ esIngreso ? 'No ha entrado y no lo estamos sumando.' : 'No se ha visto el gasto y lo seguimos restando.' }}
    </p>
    <ul class="divide-y divide-tierra-200 dark:divide-tierra-700">
      <li v-for="p in pendientes" :key="p.clave" class="space-y-2 py-3">
        <p class="flex flex-wrap justify-between gap-x-3 text-sm">
          <span class="min-w-0 wrap-break-word">{{ p.rubro }} · {{ formatearMes(p.mes) }}</span>
          <strong class="tabular-nums">{{ formatearMonto(p.monto) }}</strong>
        </p>
        <p v-if="notaDePlazo(p, hoy)" class="text-xs text-tierra-600 dark:text-tierra-300">
          {{ notaDePlazo(p, hoy) }}
        </p>
        <div v-permiso="'presupuestos.dinero.editar'" class="flex flex-wrap gap-2">
          <BotonBase pequeno :deshabilitado="trabajando" @click="emit('siTodavia', p)">Sí, este mes</BotonBase>
          <BotonBase pequeno variante="secundario" @click="emit('marcar', p, 'ya_se_hizo')">
            {{ esIngreso ? 'Ya lo recibí' : 'Ya lo pagué' }}
          </BotonBase>
          <BotonBase pequeno variante="secundario" @click="emit('marcar', p, 'quitar')">No</BotonBase>
        </div>
      </li>
    </ul>
    <BotonBase
      v-if="pendientes.length > 1"
      v-permiso="'presupuestos.dinero.editar'"
      pequeno
      variante="secundario"
      :deshabilitado="trabajando"
      @click="
        emit(
          'quitarTodos',
          pendientes.map((p) => p.monto),
        )
      "
    >
      Quitar todos
    </BotonBase>
  </DetallePlegable>
</template>
