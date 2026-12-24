<script setup lang="ts">
import { computed } from 'vue';
import { Plus, Trash2 } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import { opcionesDeJornaleros } from '../../composables/labores/opciones-de-labor';
import type { TrabajadorEnEdicion } from '../../composables/labores/edicion-de-labor';
import type { Jornalero } from '../../servicios/jornaleros.api';
import SelectorDeJornales from './SelectorDeJornales.vue';

/** El detalle por trabajador: cada jornalero del catálogo con sus jornales; se ve quién no está en el IGSS. */
const props = defineProps<{ jornaleros: Jornalero[]; sinIgss: string[]; puedeRegistrar?: boolean }>();
const emit = defineEmits<{ agregar: []; quitar: [clave: number] }>();
const trabajadores = defineModel<TrabajadorEnEdicion[]>({ required: true });

const hayJornaleros = computed(() => props.jornaleros.some(({ activo }) => activo));
const opcionesDe = (trabajador: TrabajadorEnEdicion) =>
  opcionesDeJornaleros(
    props.jornaleros,
    trabajadores.value.filter((otro) => otro.clave !== trabajador.clave).map(({ jornaleroId }) => jornaleroId),
  );
</script>

<template>
  <div class="space-y-3">
    <p v-if="!hayJornaleros" class="rounded-lg bg-tierra-100 p-3 text-sm dark:bg-tierra-800" role="status">
      Todavía no hay jornaleros para elegir.
      <template v-if="puedeRegistrar">
        Regístrelos en
        <RouterLink :to="{ name: 'cultivos.jornaleros' }" class="underline">Cultivos, Jornaleros</RouterLink>, o apague
        «Anotar cada trabajador» para escribir solo el total.
      </template>
      <template v-else>Apague «Anotar cada trabajador» para escribir solo el total.</template>
    </p>
    <ul class="space-y-3">
      <li
        v-for="(trabajador, indice) in trabajadores"
        :key="trabajador.clave"
        class="space-y-3 rounded-xl p-3 ring-1 ring-tierra-200 dark:ring-tierra-700"
      >
        <CampoSelector
          v-model="trabajador.jornaleroId"
          :etiqueta="`Jornalero ${indice + 1}`"
          :opciones="opcionesDe(trabajador)"
        />
        <SelectorDeJornales v-model="trabajador.jornales" :etiqueta="`Jornales de ${indice + 1}`" />
        <BotonBase variante="fantasma" pequeno :icono="Trash2" @click="emit('quitar', trabajador.clave)">
          Quitar a este trabajador
        </BotonBase>
      </li>
    </ul>
    <BotonBase variante="secundario" :icono="Plus" @click="emit('agregar')">Agregar otro trabajador</BotonBase>
    <p
      v-if="sinIgss.length"
      class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
      role="status"
    >
      No están afiliados al IGSS: {{ sinIgss.join(', ') }}. La ley obliga a inscribirlos desde el primer día; la labor
      se guarda igual y el costo no incluye sus cuotas.
    </p>
  </div>
</template>
