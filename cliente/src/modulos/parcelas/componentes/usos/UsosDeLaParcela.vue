<script setup lang="ts">
import { computed } from 'vue';
import { CalendarClock, CalendarX, Plus, Trash2, TriangleAlert } from 'lucide-vue-next';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { detallesDeUso, periodoDelUso } from '../../composables/usos/detalles-de-uso';
import { lineaDeTiempo, nombreDelUso } from '../../composables/usos/edicion-de-uso';
import type { UsoDeLaParcela } from '../../servicios/usos.api';

/**
 * La pestaña «Usos» de la ficha: la línea de tiempo de lo que ha tenido la parcela, del período más reciente al más
 * antiguo. El uso se cambia registrando uno nuevo (el servidor cierra el anterior); «Quitar» es solo para corregir
 * un período cargado por error.
 */
const props = defineProps<{ usos: UsoDeLaParcela[] }>();
const emit = defineEmits<{
  cambiar: [];
  cerrar: [uso: UsoDeLaParcela];
  eliminar: [uso: UsoDeLaParcela];
  importar: [];
}>();

const periodos = computed(() => lineaDeTiempo(props.usos));
const PERMISOS_DE_INTERCAMBIO = { importar: 'parcelas.usos.importar' };
</script>

<template>
  <section class="space-y-3" aria-labelledby="usos-de-la-parcela">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 id="usos-de-la-parcela" class="text-lg font-semibold">Usos</h2>
      <div class="flex flex-wrap gap-2">
        <AccionesDeIntercambio
          :permisos="PERMISOS_DE_INTERCAMBIO"
          nombre="usos históricos"
          @importar="emit('importar')"
        />
        <BotonBase v-permiso="'parcelas.usos.crear'" :icono="Plus" @click="emit('cambiar')">Cambiar uso</BotonBase>
      </div>
    </div>
    <EstadoVacio
      v-if="!periodos.length"
      :icono="CalendarClock"
      titulo="Esta parcela todavía no tiene uso registrado"
      descripcion="Registre para qué se usa hoy y, si lo recuerda, los usos anteriores. Cuando cambie, registre el uso nuevo y el anterior se cierra solo."
    />
    <ol v-else class="ml-2 space-y-3 border-l-2 border-tierra-200 pl-4 dark:border-tierra-700">
      <li v-for="uso in periodos" :key="uso.id" class="relative">
        <span
          class="absolute top-5 -left-[1.4rem] size-3 rounded-full ring-4 ring-white dark:ring-tierra-900"
          :class="uso.hasta === null ? 'bg-campo-600' : 'bg-tierra-400'"
          aria-hidden="true"
        />
        <TarjetaBase class="space-y-3">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div class="min-w-0">
              <p class="flex flex-wrap items-center gap-2 font-semibold">
                {{ nombreDelUso(uso) }}
                <InsigniaBase v-if="uso.hasta === null" tono="campo">Vigente</InsigniaBase>
              </p>
              <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ periodoDelUso(uso) }}</p>
            </div>
            <div class="flex flex-wrap gap-1">
              <BotonBase
                v-permiso="'parcelas.usos.crear'"
                variante="fantasma"
                pequeno
                :icono="CalendarX"
                @click="emit('cerrar', uso)"
              >
                {{ uso.hasta === null ? 'Cerrar' : 'Corregir cierre' }}
              </BotonBase>
              <BotonBase
                v-permiso="'parcelas.usos.eliminar'"
                variante="fantasma"
                pequeno
                :icono="Trash2"
                @click="emit('eliminar', uso)"
              >
                Quitar
              </BotonBase>
            </div>
          </div>
          <dl v-if="detallesDeUso(uso).length" class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div v-for="detalle in detallesDeUso(uso)" :key="detalle.etiqueta" class="min-w-0">
              <dt class="text-xs text-tierra-500">{{ detalle.etiqueta }}</dt>
              <dd class="break-words">{{ detalle.valor }}</dd>
            </div>
          </dl>
          <ul
            v-if="uso.avisos.length"
            class="space-y-1 rounded-lg bg-trigo-300/30 p-3 text-sm text-tierra-800 dark:bg-trigo-500/15 dark:text-trigo-300"
            role="note"
          >
            <li v-for="aviso in uso.avisos" :key="aviso" class="flex gap-2">
              <TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{{ aviso }}</span>
            </li>
          </ul>
        </TarjetaBase>
      </li>
    </ol>
  </section>
</template>
