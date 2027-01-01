<script setup lang="ts">
import BotonesDeDocumento from '@/modulos/core/componentes/archivos/BotonesDeDocumento.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { Correccion } from '../../servicios/correcciones.api';

/** La boleta: la ve quien ve la corrección; la adjunta solo quien la pidió, mientras esté pendiente. */
defineProps<{ correccion: Correccion; direccion: string; esMia: boolean; enviando: boolean }>();
const emit = defineEmits<{ subir: [id: string, archivo: File] }>();
</script>

<template>
  <TarjetaBase>
    <h2 class="mb-2 font-semibold">Boleta</h2>
    <BotonesDeDocumento
      nombre="la boleta"
      :tiene="correccion.tieneBoleta"
      :direccion="direccion"
      permiso="produccion.correcciones-de-peso.crear"
      :puede-subir="esMia && correccion.estado === 'pedida'"
      :enviando="enviando"
      @subir="emit('subir', correccion.id, $event)"
    />
    <p v-if="correccion.estado === 'pedida' && !correccion.tieneBoleta" class="mt-1 text-sm">
      {{
        correccion.boletaObligatoria
          ? 'La empresa pide la foto: sin ella no se puede aprobar.'
          : 'Sin boleta: quien aprueba lee cómo se comprobó el peso.'
      }}
    </p>
  </TarjetaBase>
</template>
