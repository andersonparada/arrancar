<script setup lang="ts">
import { Eye, FileCode } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { NotaCertificada, TipoDeArchivo } from '../../servicios/factura-electronica.api';

/** Las notas de crédito que el certificador emitió de esta factura. */
defineProps<{ notas: NotaCertificada[]; ocupado: string | null }>();
defineEmits<{ bajar: [tramiteId: string, tipo: TipoDeArchivo] }>();
</script>

<template>
  <div class="space-y-2">
    <h3 class="text-sm font-semibold">Notas de crédito</h3>
    <ul class="space-y-2">
      <li v-for="nota in notas" :key="nota.tramiteId" class="flex flex-wrap items-center gap-2 text-sm">
        <span class="min-w-0 break-all">{{ nota.documento }}</span>
        <BotonBase
          v-if="nota.tienePdf"
          variante="secundario"
          pequeno
          :icono="Eye"
          :cargando="ocupado === `${nota.tramiteId}:pdf`"
          :aria-label="`Ver la nota ${nota.documento}`"
          @click="$emit('bajar', nota.tramiteId, 'pdf')"
        >
          Ver
        </BotonBase>
        <BotonBase
          v-if="nota.tieneXml"
          variante="secundario"
          pequeno
          :icono="FileCode"
          :cargando="ocupado === `${nota.tramiteId}:xml`"
          :aria-label="`Bajar el XML de la nota ${nota.documento}`"
          @click="$emit('bajar', nota.tramiteId, 'xml')"
        >
          XML
        </BotonBase>
      </li>
    </ul>
  </div>
</template>
