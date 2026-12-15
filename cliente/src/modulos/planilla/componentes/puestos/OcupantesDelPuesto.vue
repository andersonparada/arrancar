<script setup lang="ts">
import { Users } from 'lucide-vue-next';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { resumenDeOcupantes, textoDelSalario } from '../../composables/puestos/detalles-de-puesto';
import type { OcupanteDelPuesto } from '../../servicios/puestos.api';

/** Quienes ocupan hoy el puesto, con su condición vigente. Los ajustados ya no coinciden con el puesto. */
defineProps<{ ocupantes: OcupanteDelPuesto[]; verMontos: boolean }>();
</script>

<template>
  <TarjetaBase>
    <h2 class="text-base font-semibold">Quiénes lo ocupan</h2>
    <p class="mt-1 text-sm text-tierra-600 dark:text-tierra-300" role="status">{{ resumenDeOcupantes(ocupantes) }}</p>
    <EstadoVacio
      v-if="!ocupantes.length"
      class="mt-3"
      :icono="Users"
      titulo="Sin personas en este puesto"
      descripcion="Aparecen aquí cuando una condición vigente de un trabajador usa el puesto, o si el alcance de su usuario no las incluye."
    />
    <ul v-else class="mt-3 divide-y divide-tierra-100 dark:divide-tierra-700">
      <li
        v-for="ocupante in ocupantes"
        :key="ocupante.condicion.id"
        class="flex flex-col gap-1 py-2 sm:flex-row sm:items-center sm:justify-between"
      >
        <div class="min-w-0">
          <p class="truncate font-medium">{{ ocupante.trabajadorNombre }}</p>
          <p class="text-xs text-tierra-600 dark:text-tierra-300">
            {{ ocupante.trabajadorCodigo }} · desde {{ formatearFecha(ocupante.condicion.vigenteDesde) }}
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-2 text-sm">
          <span v-if="verMontos">{{ textoDelSalario(ocupante.condicion) }}</span>
          <InsigniaBase v-if="ocupante.condicion.ajustada" tono="trigo">Ajustada</InsigniaBase>
          <InsigniaBase v-else tono="campo">Igual al puesto</InsigniaBase>
        </div>
      </li>
    </ul>
  </TarjetaBase>
</template>
