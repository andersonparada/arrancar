<script setup lang="ts">
import { ScrollText } from 'lucide-vue-next';
import CampoSelector from '../componentes/CampoSelector.vue';
import EncabezadoPagina from '../componentes/EncabezadoPagina.vue';
import EstadoVacio from '../componentes/EstadoVacio.vue';
import { FILTROS_DE_BITACORA, nombreDeLaAccion } from '../composables/plataforma/entrada-de-bitacora';
import { usarBitacora } from '../composables/plataforma/usar-bitacora';
import { VENTANAS_CORE } from '../textos';
import { formatearFechaHora } from '../utilidades/formato';

const { entradas, filtro, detalleDeLaEntrada } = usarBitacora();
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="VENTANAS_CORE.bitacora.titulo" :descripcion="VENTANAS_CORE.bitacora.descripcion" />

    <CampoSelector v-model="filtro" class="mb-4 sm:max-w-xs" etiqueta="Mostrar" :opciones="FILTROS_DE_BITACORA" />

    <EstadoVacio v-if="!entradas.length" :icono="ScrollText" titulo="Sin registros" />
    <div
      v-else
      class="overflow-x-auto rounded-2xl bg-white ring-1 ring-tierra-200/70 dark:bg-tierra-800/60 dark:ring-tierra-700"
    >
      <table class="w-full text-left text-sm">
        <thead
          class="border-b border-tierra-100 text-xs tracking-wide text-tierra-500 uppercase dark:border-tierra-700"
        >
          <tr>
            <th class="px-4 py-3 font-medium">Fecha</th>
            <th class="px-4 py-3 font-medium">Usuario</th>
            <th class="px-4 py-3 font-medium">Acción</th>
            <th class="px-4 py-3 font-medium">Detalle</th>
            <th class="px-4 py-3 font-medium">Empresa</th>
            <th class="px-4 py-3 font-medium">IP</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-tierra-100 dark:divide-tierra-700">
          <tr v-for="entrada in entradas" :key="entrada.id">
            <td class="px-4 py-3 whitespace-nowrap">{{ formatearFechaHora(entrada.creadoEn) }}</td>
            <td class="px-4 py-3">{{ entrada.usuarioNombre }}</td>
            <td class="px-4 py-3">{{ nombreDeLaAccion(entrada.accion) }}</td>
            <td class="px-4 py-3 font-mono text-xs">
              <p v-for="linea in detalleDeLaEntrada(entrada)" :key="linea" class="break-all">{{ linea }}</p>
              <p v-if="!detalleDeLaEntrada(entrada).length">—</p>
            </td>
            <td class="px-4 py-3">{{ entrada.empresaNombre ?? '—' }}</td>
            <td class="px-4 py-3 font-mono text-xs">{{ entrada.direccionIp ?? '—' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
