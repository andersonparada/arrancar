<script setup lang="ts">
import { computed } from 'vue';
import { Download, FileSearch, History } from 'lucide-vue-next';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { textoDeAvisosDelCierre, textoDelUltimoCierre } from '../composables/resumen-de-cierre';
import type { CargaInicial } from '../servicios/cierre-de-carga.tipos';

/**
 * La línea del último cierre y, con el permiso, ver su revisión, exportarla y abrir el historial. El historial también
 * sale con la carga abierta: ahí están los cambios de la fecha de inicio.
 */
const props = defineProps<{ carga: CargaInicial; exportando: boolean }>();
const emit = defineEmits<{ verRevision: []; exportar: []; verHistorial: [] }>();

const sesion = usarSesion();
const linea = computed(() => textoDelUltimoCierre(props.carga));
const avisos = computed(() => textoDeAvisosDelCierre(props.carga));
const hayRevision = computed(() => props.carga.ultimoCierre?.revisionGuardada ?? false);
/** Exportar el último cierre busca su id en el historial, así que pide también el permiso de verlo. */
const puedeExportar = computed(
  () => sesion.puede('empresas.carga-inicial.exportar') && sesion.puede('empresas.carga-inicial.ver-cierres'),
);
</script>

<template>
  <div v-if="carga.fechaDeInicio" class="space-y-2">
    <p v-if="linea" class="break-words text-sm text-tierra-700 dark:text-tierra-200">
      {{ linea }} <span v-if="avisos" class="text-tierra-500">{{ avisos }}</span>
    </p>
    <div class="flex flex-wrap gap-2">
      <BotonBase
        v-if="hayRevision"
        v-permiso="'empresas.carga-inicial.ver-cierres'"
        variante="secundario"
        pequeno
        :icono="FileSearch"
        @click="emit('verRevision')"
      >
        Ver revisión
      </BotonBase>
      <BotonBase
        v-if="hayRevision && puedeExportar"
        variante="secundario"
        pequeno
        :icono="Download"
        :cargando="exportando"
        @click="emit('exportar')"
      >
        Exportar revisión
      </BotonBase>
      <BotonBase
        v-permiso="'empresas.carga-inicial.ver-cierres'"
        variante="fantasma"
        pequeno
        :icono="History"
        @click="emit('verHistorial')"
      >
        Historial
      </BotonBase>
    </div>
  </div>
</template>
