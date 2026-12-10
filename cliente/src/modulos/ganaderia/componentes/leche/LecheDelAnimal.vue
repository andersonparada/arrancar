<script setup lang="ts">
import { Milk, Pencil, ShieldAlert, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { NOMBRES_DE_DESTINO_DE_CONTROL } from '../../composables/leche/textos-de-leche';
import { usarUnidadDeLeche } from '../../composables/leche/usar-unidad-de-leche';
import type { ControlLechero } from '../../servicios/controles-lecheros.api';

/**
 * La pestaña Leche de una hembra: su retiro vigente y sus controles lecheros, del más reciente al más antiguo. Si la
 * empresa no lleva el control por hembra, lo dice y manda al ordeño del día.
 */
defineProps<{ controles: ControlLechero[]; retiroHasta: string | null; controlEncendido: boolean }>();
const { mostrar, nombre } = usarUnidadDeLeche();
const emit = defineEmits<{ registrar: []; corregir: [control: ControlLechero]; eliminar: [control: ControlLechero] }>();
</script>

<template>
  <div class="space-y-4">
    <div
      v-if="retiroHasta"
      class="flex gap-3 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-200"
      role="alert"
    >
      <ShieldAlert class="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <p>
        <strong>En retiro de leche</strong> hasta el {{ formatearFecha(retiroHasta) }}: su leche va a descarte y no se
        vende.
      </p>
    </div>
    <EstadoVacio
      v-if="!controles.length"
      :icono="Milk"
      :titulo="controlEncendido ? 'Esta hembra todavía no tiene controles' : 'El control por hembra está apagado'"
      :descripcion="
        controlEncendido
          ? `Anote aquí las ${nombre} que da cada día; el ordeño del día sigue siendo el total del tanque.`
          : 'La leche se anota por día en «Ordeño del día». Para llevar el control hembra por hembra, enciéndalo en la configuración de Ganadería.'
      "
    >
      <BotonBase v-if="controlEncendido" v-permiso="'ganaderia.leche.crear'" :icono="Milk" @click="emit('registrar')">
        Anotar el primero
      </BotonBase>
    </EstadoVacio>
    <TarjetaBase v-else>
      <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 class="font-semibold">Controles lecheros</h2>
        <BotonBase
          v-if="controlEncendido"
          v-permiso="'ganaderia.leche.crear'"
          :icono="Milk"
          pequeno
          @click="emit('registrar')"
        >
          Anotar control
        </BotonBase>
      </div>
      <ul class="divide-y divide-tierra-200 dark:divide-tierra-700">
        <li
          v-for="control in controles"
          :key="control.id"
          class="flex flex-wrap items-center justify-between gap-2 py-2.5"
        >
          <p class="min-w-0 font-medium">
            {{ formatearFecha(control.fecha) }} · {{ mostrar(control.litros) }}
            <span class="text-sm font-normal text-tierra-600 dark:text-tierra-300"
              >· {{ NOMBRES_DE_DESTINO_DE_CONTROL[control.destino] }}</span
            >
            <InsigniaBase v-if="control.retiroForzado" tono="rojo" class="ml-1">Retiro forzado</InsigniaBase>
          </p>
          <div class="flex gap-1">
            <BotonBase
              v-permiso="'ganaderia.leche.editar'"
              variante="secundario"
              pequeno
              :icono="Pencil"
              :aria-label="`Corregir el control del ${formatearFecha(control.fecha)}`"
              @click="emit('corregir', control)"
            >
              Corregir
            </BotonBase>
            <BotonBase
              v-permiso="'ganaderia.leche.eliminar'"
              variante="fantasma"
              pequeno
              :icono="Trash2"
              :aria-label="`Eliminar el control del ${formatearFecha(control.fecha)}`"
              @click="emit('eliminar', control)"
            >
              Eliminar
            </BotonBase>
          </div>
        </li>
      </ul>
    </TarjetaBase>
  </div>
</template>
