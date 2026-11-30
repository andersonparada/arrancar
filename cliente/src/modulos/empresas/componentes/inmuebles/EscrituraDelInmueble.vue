<script setup lang="ts">
import BotonesDeDocumento from '@/modulos/core/componentes/archivos/BotonesDeDocumento.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';

/** La escritura del inmueble (PDF o foto): verla en otra pestaña y subirla o reemplazarla con `inmuebles.editar`. */
defineProps<{ tiene: boolean; direccion: string; enviando: boolean }>();
const emit = defineEmits<{ subir: [archivo: File] }>();
</script>

<template>
  <TarjetaBase class="space-y-2">
    <h2 class="text-lg font-semibold">Escritura</h2>
    <p class="text-sm text-tierra-500">
      {{
        tiene
          ? 'La escritura del inmueble está guardada. Puede abrirla o reemplazarla por una versión nueva.'
          : 'Aún no se subió la escritura. Suba el PDF o una foto nítida (JPEG, PNG o WebP; PDF hasta 10 MB, fotos hasta 15 MB).'
      }}
    </p>
    <BotonesDeDocumento
      nombre="la escritura"
      :tiene="tiene"
      :direccion="direccion"
      permiso="empresas.inmuebles.editar"
      :enviando="enviando"
      @subir="emit('subir', $event)"
    />
  </TarjetaBase>
</template>
