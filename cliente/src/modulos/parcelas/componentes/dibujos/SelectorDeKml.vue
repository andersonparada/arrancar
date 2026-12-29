<script setup lang="ts">
import { useId } from 'vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';

defineProps<{ leyendo: boolean; problema: string | null }>();
const emit = defineEmits<{ elegido: [archivo: File] }>();
const id = useId();

function alCambiar(evento: Event): void {
  const campo = evento.target as HTMLInputElement;
  const archivo = campo.files?.[0];
  // Se vacía para que elegir otra vez el mismo archivo (ya corregido) lo vuelva a leer.
  campo.value = '';
  if (archivo) emit('elegido', archivo);
}
</script>

<template>
  <TarjetaBase>
    <div class="space-y-3 text-sm">
      <p>
        En Google Earth, dibuje el contorno con «Polígono», haga clic derecho sobre él, elija «Guardar lugar como» y el
        tipo <strong>KML</strong>. También sirve el KML que le entregue el agrimensor.
      </p>
      <label :for="id" class="block font-medium">Archivo KML (hasta 1 MB)</label>
      <input
        :id="id"
        type="file"
        accept=".kml,.kmz,application/vnd.google-earth.kml+xml"
        :disabled="leyendo"
        :aria-describedby="problema ? `${id}-problema` : undefined"
        class="block w-full rounded-lg text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-campo-700 file:px-3 file:py-2 file:font-medium file:text-white"
        @change="alCambiar"
      />
      <p v-if="leyendo" role="status">Leyendo el archivo…</p>
      <p v-if="problema" :id="`${id}-problema`" role="alert" class="text-red-700 dark:text-red-300">{{ problema }}</p>
    </div>
  </TarjetaBase>
</template>
