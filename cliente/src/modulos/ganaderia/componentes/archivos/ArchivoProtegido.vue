<script setup lang="ts">
import { Camera, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import BotonesDeDocumento from '@/modulos/core/componentes/archivos/BotonesDeDocumento.vue';
import { ACEPTAR_FOTO } from '../../composables/archivos/reglas-de-archivos';
import BotonParaElegirArchivo from './BotonParaElegirArchivo.vue';

/**
 * Un archivo protegido de Ganadería: las acciones comunes (ver, subir, reemplazar) más «Tomar foto», que solo aparece
 * en pantallas táctiles, y «Quitar» cuando el registro lo admite. Quien lo usa sube y quita.
 */
defineProps<{
  /** Qué es, con su artículo: «la imagen», «el archivo». */
  nombre: string;
  /** De qué registro, para quien usa lector de pantalla. */
  contexto: string;
  tiene: boolean;
  direccion: string;
  permiso: string;
  puedeSubir: boolean;
  sePuedeQuitar?: boolean;
  enviando?: boolean;
}>();
const emit = defineEmits<{ subir: [archivo: File]; quitar: [] }>();
</script>

<template>
  <div class="flex flex-wrap items-center gap-1" role="group" :aria-label="`${nombre} de ${contexto}`">
    <BotonesDeDocumento
      :nombre="nombre"
      :tiene="tiene"
      :direccion="direccion"
      :permiso="permiso"
      :puede-subir="puedeSubir"
      :enviando="enviando"
      @subir="emit('subir', $event)"
    />
    <span v-if="puedeSubir" v-permiso="permiso" class="contents">
      <span class="hidden pointer-coarse:contents">
        <BotonParaElegirArchivo
          camara
          :aceptar="ACEPTAR_FOTO"
          :etiqueta="`Tomar foto para ${nombre} de ${contexto}`"
          :icono="Camera"
          :cargando="enviando"
          @elegir="emit('subir', $event)"
        >
          Tomar foto
        </BotonParaElegirArchivo>
      </span>
    </span>
    <span v-if="sePuedeQuitar && tiene" v-permiso="permiso" class="contents">
      <BotonBase variante="fantasma" pequeno :icono="Trash2" :deshabilitado="enviando" @click="emit('quitar')">
        Quitar
        <span class="sr-only">{{ nombre }}</span>
      </BotonBase>
    </span>
  </div>
</template>
