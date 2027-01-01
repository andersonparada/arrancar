<script setup lang="ts">
import { CircleCheck } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { resumenDeCierre, resumenDelReproceso, valorDeCifra } from '../composables/logica-de-cierre';
import type { RevisionDelCierre } from '../servicios/periodos.api';
import ListaDeFaltantes from './anio/ListaDeFaltantes.vue';
import ListaDeHallazgosDeCierre from './ListaDeHallazgosDeCierre.vue';

/**
 * La lista de control de un mes antes de cerrarlo: las cifras, los hallazgos y, si alguno pide motivo, el campo para
 * escribirlo. Cerrar solo se ofrece a quien tiene el permiso, y se bloquea hasta escribir el motivo que se exige.
 */
defineProps<{
  abierta: boolean;
  titulo: string;
  revision: RevisionDelCierre | null;
  revisando: boolean;
  enviando: boolean;
  puedeCerrar: boolean;
  errores: Record<string, string>;
}>();
const motivo = defineModel<string>('motivo', { required: true });
const emit = defineEmits<{ cerrar: []; confirmar: [] }>();
</script>

<template>
  <VentanaModal :abierta="abierta" :titulo="titulo" ancha @cerrar="emit('cerrar')">
    <p v-if="revisando || !revision" class="text-sm text-tierra-500" role="status">
      Revisando el mes y procesando los hechos pendientes…
    </p>
    <div v-else class="space-y-4">
      <p
        v-if="resumenDelReproceso(revision.reproceso)"
        class="rounded-lg bg-tierra-100 p-3 text-sm dark:bg-tierra-800"
        role="status"
      >
        {{ resumenDelReproceso(revision.reproceso) }}
      </p>
      <dl class="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div v-for="cifra in revision.cifras" :key="cifra.clave" class="min-w-0">
          <dt class="text-xs text-tierra-500">{{ cifra.etiqueta }}</dt>
          <dd class="truncate text-lg font-semibold tabular-nums">{{ valorDeCifra(cifra) }}</dd>
        </div>
      </dl>

      <ListaDeFaltantes
        v-if="revision.faltantes.length"
        :faltantes="revision.faltantes"
        :ejercicio="revision.ejercicio"
      />
      <ListaDeHallazgosDeCierre v-if="revision.hallazgos.length" :hallazgos="revision.hallazgos" :periodo="revision" />
      <p
        v-else-if="!revision.faltantes.length"
        class="flex items-center gap-2 text-sm text-campo-800 dark:text-campo-300"
      >
        <CircleCheck class="size-4" aria-hidden="true" /> Sin hallazgos: el mes está listo para cerrar.
      </p>

      <form
        v-if="revision.exigeMotivo && !revision.faltantes.length"
        id="form-cierre"
        novalidate
        @submit.prevent="emit('confirmar')"
      >
        <CampoTexto
          v-model="motivo"
          etiqueta="Motivo para cerrar con estos hallazgos"
          requerido
          multilinea
          contar
          :longitud-maxima="500"
          ayuda="Qué se decidió hacer con lo de arriba; queda guardado con el cierre."
          :error="errores.motivo"
        />
      </form>
      <p v-if="!revision.faltantes.length" class="rounded-lg bg-tierra-100 p-3 text-sm dark:bg-tierra-800">
        {{ resumenDeCierre(revision, revision.hallazgos) }}
      </p>
    </div>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase
        v-if="revision"
        v-permiso="'contabilidad.periodos.cerrar'"
        :cargando="enviando"
        :deshabilitado="!puedeCerrar"
        @click="emit('confirmar')"
      >
        Cerrar el mes
      </BotonBase>
    </template>
  </VentanaModal>
</template>
