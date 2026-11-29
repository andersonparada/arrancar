<script setup lang="ts">
import { CheckCircle2, TriangleAlert } from 'lucide-vue-next';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { CuadreConLaSat } from '../../servicios/cuadre.api';
import { TEXTO_DE_QUE_CUADRA } from '../../textos-del-cuadre';

defineProps<{ cuadre: CuadreConLaSat }>();
</script>

<template>
  <TarjetaBase class="mb-6">
    <p v-if="cuadre.cuadra" class="flex items-center gap-2 font-medium text-campo-700 dark:text-campo-300">
      <CheckCircle2 class="size-5 shrink-0" aria-hidden="true" />
      {{ TEXTO_DE_QUE_CUADRA }}
    </p>
    <dl v-if="cuadre.hayCarga" class="mt-2 grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
      <div>
        <dt class="text-xs text-tierra-500">Último archivo subido</dt>
        <dd>{{ cuadre.ultimaImportacion ? formatearFecha(cuadre.ultimaImportacion) : 'Ninguno' }}</dd>
      </div>
      <div>
        <dt class="text-xs text-tierra-500">Vence la declaración del IVA</dt>
        <dd>{{ formatearFecha(cuadre.vencimientoDeLaDeclaracion) }}</dd>
      </div>
      <div>
        <dt class="text-xs text-tierra-500">Mes declarado</dt>
        <dd>{{ cuadre.declarado ? 'Sí' : 'No' }}</dd>
      </div>
    </dl>
    <ul v-if="cuadre.avisos.length" class="mt-3 space-y-2" role="status">
      <li
        v-for="aviso in cuadre.avisos"
        :key="aviso"
        class="flex items-start gap-2 text-sm text-tierra-800 dark:text-tierra-100"
      >
        <TriangleAlert class="mt-0.5 size-4 shrink-0 text-trigo-600" aria-hidden="true" />
        {{ aviso }}
      </li>
    </ul>
  </TarjetaBase>
</template>
