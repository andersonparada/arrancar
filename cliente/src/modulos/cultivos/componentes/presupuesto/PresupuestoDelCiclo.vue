<script setup lang="ts">
import { Copy, PiggyBank, Plus } from 'lucide-vue-next';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  deCentavos,
  nombreDelMes,
  type TablaDePresupuesto,
} from '../../composables/presupuesto/edicion-de-presupuesto';
import type { RenglonDePresupuesto } from '../../servicios/presupuesto.api';
import RenglonesDeUnRubro from './RenglonesDeUnRubro.vue';

/**
 * El presupuesto del ciclo: arriba, la tabla rubro por mes con sus totales; abajo, los renglones de cada rubro para
 * editarlos o quitarlos. Solo se edita mientras el ciclo está abierto.
 */
defineProps<{ tabla: TablaDePresupuesto; cargando: boolean; editable: boolean }>();
const emit = defineEmits<{
  agregar: [];
  copiar: [];
  editar: [renglon: RenglonDePresupuesto];
  quitar: [renglon: RenglonDePresupuesto];
  exportar: [];
  importar: [];
}>();
const PERMISOS_DE_INTERCAMBIO = { importar: 'cultivos.ciclos.importar', exportar: 'cultivos.ciclos.exportar' };
const dinero = (centavos: number | undefined): string => (centavos ? formatearMonto(deCentavos(centavos)) : '—');
</script>

<template>
  <TarjetaBase role="region" aria-labelledby="titulo-del-presupuesto" class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 id="titulo-del-presupuesto" class="text-lg font-semibold">Presupuesto</h2>
        <p class="text-sm text-tierra-600 dark:text-tierra-300">
          Total presupuestado: <strong>{{ dinero(tabla.total) }}</strong>
        </p>
      </div>
      <span class="flex flex-wrap gap-2">
        <AccionesDeIntercambio
          :permisos="PERMISOS_DE_INTERCAMBIO"
          nombre="presupuesto"
          @exportar="emit('exportar')"
          @importar="emit('importar')"
        />
        <template v-if="editable">
          <BotonBase v-permiso="'cultivos.ciclos.editar'" variante="secundario" :icono="Copy" @click="emit('copiar')">
            Copiar de otro ciclo
          </BotonBase>
          <BotonBase v-permiso="'cultivos.ciclos.editar'" :icono="Plus" @click="emit('agregar')"
            >Agregar renglón</BotonBase
          >
        </template>
      </span>
    </div>

    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!tabla.filas.length"
      :icono="PiggyBank"
      titulo="Este ciclo todavía no tiene presupuesto"
      descripcion="Anote lo que piensa gastar, por rubro y por mes, o cópielo de un ciclo parecido. Después verá cuánto lleva gastado contra lo presupuestado."
    />
    <template v-else>
      <div class="overflow-x-auto rounded-xl ring-1 ring-tierra-200 dark:ring-tierra-700">
        <table class="w-full min-w-max text-sm">
          <caption class="sr-only">
            Presupuesto del ciclo por rubro y por mes
          </caption>
          <thead class="bg-tierra-50 text-left text-xs text-tierra-600 dark:bg-tierra-800 dark:text-tierra-300">
            <tr>
              <th scope="col" class="px-3 py-2 font-medium">Rubro</th>
              <th v-for="mes in tabla.meses" :key="mes" scope="col" class="px-3 py-2 text-right font-medium">
                {{ nombreDelMes(mes) }}
              </th>
              <th scope="col" class="px-3 py-2 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="fila in tabla.filas"
              :key="fila.rubroId"
              class="border-t border-tierra-200 dark:border-tierra-700"
            >
              <th scope="row" class="px-3 py-2 text-left font-medium">{{ fila.rubroNombre }}</th>
              <td v-for="mes in tabla.meses" :key="mes" class="px-3 py-2 text-right tabular-nums">
                {{ dinero(fila.porMes[mes]) }}
              </td>
              <td class="px-3 py-2 text-right font-medium tabular-nums">{{ dinero(fila.total) }}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr class="border-t-2 border-tierra-300 font-semibold dark:border-tierra-600">
              <th scope="row" class="px-3 py-2 text-left">Total</th>
              <td v-for="mes in tabla.meses" :key="mes" class="px-3 py-2 text-right tabular-nums">
                {{ dinero(tabla.totalPorMes[mes]) }}
              </td>
              <td class="px-3 py-2 text-right tabular-nums">{{ dinero(tabla.total) }}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <RenglonesDeUnRubro
        v-for="fila in tabla.filas"
        :key="fila.rubroId"
        :fila="fila"
        :editable="editable"
        @editar="emit('editar', $event)"
        @quitar="emit('quitar', $event)"
      />
    </template>
  </TarjetaBase>
</template>
