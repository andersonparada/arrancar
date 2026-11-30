<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { PropuestaDeBaja, PropuestaDeTraslado } from '../../servicios/inventarios.api';

/**
 * Lo que el inventario cerrado propone: dar de baja los faltantes (se pueden quitar los que no) y trasladar lo hallado
 * en otra localidad, una boleta por destino. El cierre no hizo nada de esto: cada acción se confirma aquí.
 */
defineProps<{
  bajas: PropuestaDeBaja[];
  elegidas: number;
  estaElegida: (activoId: string) => boolean;
  destinos: Map<string, PropuestaDeTraslado[]>;
  nombreDeLocalidad: (id: string) => string;
}>();
const emit = defineEmits<{ alternar: [activoId: string]; darDeBaja: []; trasladar: [destinoId: string] }>();
</script>

<template>
  <section aria-labelledby="propuestas" class="space-y-3">
    <h2 id="propuestas" class="font-semibold">Lo que propone este inventario</h2>

    <TarjetaBase v-if="bajas.length" class="space-y-3">
      <h3 class="text-sm font-semibold">Dar de baja por faltante ({{ bajas.length }})</h3>
      <ul class="divide-y divide-tierra-200 dark:divide-tierra-700">
        <li v-for="baja in bajas" :key="baja.activoId" class="py-2">
          <label class="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              class="mt-1 size-5 shrink-0 accent-campo-600"
              :checked="estaElegida(baja.activoId)"
              @change="emit('alternar', baja.activoId)"
            />
            <span class="min-w-0 text-sm">
              <span class="block font-medium break-words">{{ baja.codigo }} · {{ baja.descripcion }}</span>
              <span class="text-tierra-600 dark:text-tierra-300">
                Faltan {{ baja.cantidad }} {{ baja.cantidad === 1 ? 'pieza' : 'piezas'
                }}<template v-if="baja.divide"> (se divide el grupo)</template>.
              </span>
            </span>
          </label>
        </li>
      </ul>
      <span v-permiso="'activos-fijos.bajas.crear'" class="block">
        <BotonBase
          class="w-full sm:w-auto"
          variante="peligro"
          :deshabilitado="elegidas === 0"
          @click="emit('darDeBaja')"
        >
          Dar de baja {{ elegidas }} {{ elegidas === 1 ? 'faltante' : 'faltantes' }}
        </BotonBase>
      </span>
    </TarjetaBase>

    <TarjetaBase v-for="[destinoId, lista] in destinos" :key="destinoId" class="space-y-3">
      <h3 class="text-sm font-semibold">Trasladar a {{ nombreDeLocalidad(destinoId) }} ({{ lista.length }})</h3>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Se hallaron allá, pero el sistema los tiene en otro lugar.
      </p>
      <ul class="space-y-1 text-sm">
        <li v-for="traslado in lista" :key="traslado.activoId" class="break-words">
          {{ traslado.codigo }} · {{ traslado.descripcion }}
        </li>
      </ul>
      <span v-permiso="'activos-fijos.traslados.crear'" class="block">
        <BotonBase class="w-full sm:w-auto" @click="emit('trasladar', destinoId)">
          Trasladar {{ lista.length }} {{ lista.length === 1 ? 'activo' : 'activos' }}
        </BotonBase>
      </span>
    </TarjetaBase>
  </section>
</template>
