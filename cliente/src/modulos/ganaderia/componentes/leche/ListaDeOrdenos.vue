<script setup lang="ts">
import { Milk, Pencil, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { usarUnidadDeLeche } from '../../composables/leche/usar-unidad-de-leche';
import {
  NOMBRES_DE_TURNO,
  nombreDeEspecie,
  resumenDeDestinos,
  resumenDeEntregas,
} from '../../composables/leche/textos-de-leche';
import type { Ordeno } from '../../servicios/leche.api';

/** Los ordeños de los últimos días de la finca, del más reciente al más antiguo, para corregir o eliminar. */
defineProps<{ ordenos: Ordeno[]; dias: number; corrigiendoId: string | null }>();
const emit = defineEmits<{ corregir: [ordeno: Ordeno]; eliminar: [ordeno: Ordeno] }>();
const { unidad, mostrar } = usarUnidadDeLeche();
</script>

<template>
  <EstadoVacio
    v-if="!ordenos.length"
    :icono="Milk"
    :titulo="`Sin ordeños en los últimos ${dias} días`"
    descripcion="Registre el primero arriba: la fecha, el turno y el total del tanque."
  />
  <TarjetaBase v-else>
    <h2 class="mb-1 font-semibold">Últimos {{ dias }} días</h2>
    <ul class="divide-y divide-tierra-200 dark:divide-tierra-700">
      <li v-for="ordeno in ordenos" :key="ordeno.id" class="flex flex-wrap items-center justify-between gap-2 py-3">
        <div class="min-w-0">
          <p class="font-medium">
            {{ formatearFecha(ordeno.fecha) }} · {{ NOMBRES_DE_TURNO[ordeno.turno] }}
            <span class="text-sm font-normal text-tierra-600 dark:text-tierra-300">
              · {{ nombreDeEspecie(ordeno.especie) }} · {{ mostrar(ordeno.litrosTotales) }}
              <template v-if="ordeno.hembrasOrdenadas !== null">· {{ ordeno.hembrasOrdenadas }} hembras</template>
            </span>
          </p>
          <p class="text-xs text-tierra-600 dark:text-tierra-300">{{ resumenDeDestinos(ordeno, unidad) }}</p>
          <p v-if="ordeno.entregas.length" class="text-xs text-tierra-600 dark:text-tierra-300">
            A: {{ resumenDeEntregas(ordeno, unidad) }}
          </p>
        </div>
        <div class="flex gap-1">
          <BotonBase
            v-permiso="'ganaderia.leche.editar'"
            variante="secundario"
            pequeno
            :icono="Pencil"
            :deshabilitado="corrigiendoId === ordeno.id"
            :aria-label="`Corregir el ordeño del ${formatearFecha(ordeno.fecha)}, turno ${NOMBRES_DE_TURNO[ordeno.turno]}`"
            @click="emit('corregir', ordeno)"
          >
            Corregir
          </BotonBase>
          <BotonBase
            v-permiso="'ganaderia.leche.eliminar'"
            variante="fantasma"
            pequeno
            :icono="Trash2"
            :aria-label="`Eliminar el ordeño del ${formatearFecha(ordeno.fecha)}, turno ${NOMBRES_DE_TURNO[ordeno.turno]}`"
            @click="emit('eliminar', ordeno)"
          >
            Eliminar
          </BotonBase>
        </div>
      </li>
    </ul>
  </TarjetaBase>
</template>
