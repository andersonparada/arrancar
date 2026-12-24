<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { errorDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { NOMBRES_DE_BASE } from '../../composables/repartos/detalles-de-reparto';
import type { PropuestaDeReparto } from '../../servicios/repartos.api';

/** Lo que el servidor propone para cada ciclo; el usuario puede corregir cada monto. */
defineProps<{ propuesta: PropuestaDeReparto; noAbsorbido: string | null }>();
const montos = defineModel<Record<string, string>>({ required: true });
</script>

<template>
  <section class="space-y-3" aria-label="Reparto propuesto">
    <dl class="grid grid-cols-2 gap-2 text-sm">
      <div>
        <dt class="text-tierra-500">Saldo de la bolsa</dt>
        <dd class="font-medium">{{ formatearMonto(propuesta.saldoDeLaBolsa) }}</dd>
      </div>
      <div>
        <dt class="text-tierra-500">Base</dt>
        <dd class="font-medium">{{ NOMBRES_DE_BASE[propuesta.base] }}</dd>
      </div>
    </dl>
    <ul v-if="propuesta.lineas.length" class="space-y-2">
      <li
        v-for="linea in propuesta.lineas"
        :key="linea.cicloId"
        class="grid grid-cols-[1fr_9rem] items-end gap-3 rounded-lg border border-tierra-200 p-2 dark:border-tierra-700"
      >
        <span class="min-w-0 text-sm">
          <span class="block truncate font-medium">{{ linea.cicloCodigo }}</span>
          <span class="text-xs text-tierra-500">Propuesto: {{ formatearMonto(linea.monto) }}</span>
        </span>
        <CampoTexto
          v-model="montos[linea.cicloId]"
          :etiqueta="`Monto de ${linea.cicloCodigo} (Q)`"
          modo-de-entrada="decimal"
          :revisar="errorDeMonto"
        />
      </li>
    </ul>
    <p v-else class="text-sm text-tierra-600 dark:text-tierra-300">
      No hay ciclos a quienes repartir: todo va a gasto.
    </p>
    <p class="text-sm" role="status">
      Va a gasto (no lo absorbe ningún ciclo):
      <strong>{{ noAbsorbido === null ? 'hay cifras por revisar' : formatearMonto(noAbsorbido) }}</strong>
    </p>
    <p
      v-for="aviso in propuesta.avisos"
      :key="aviso.mensaje"
      class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
      role="note"
    >
      {{ aviso.mensaje }}
    </p>
  </section>
</template>
