<script setup lang="ts">
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { direccionDelArchivoDeFierro, idDelArchivoDeFierro } from '../../composables/fierros/direccion-del-archivo';
import type { ArchivoDeFierro, Fierro } from '../../servicios/fierros.api';
import ArchivoProtegido from '../archivos/ArchivoProtegido.vue';

/** La imagen de la marca y el documento de su registro. */
defineProps<{ fierro: Fierro | null; enCurso: string | null }>();
const emit = defineEmits<{
  cerrar: [];
  subir: [cual: ArchivoDeFierro, archivo: File];
  quitar: [cual: ArchivoDeFierro];
}>();

const SECCIONES: { cual: ArchivoDeFierro; titulo: string; nombre: string }[] = [
  { cual: 'imagen', titulo: 'Imagen de la marca', nombre: 'la imagen' },
  { cual: 'documento', titulo: 'Documento del registro (PDF o foto)', nombre: 'el documento' },
];
</script>

<template>
  <VentanaModal
    :abierta="fierro !== null"
    :titulo="`Archivos del fierro ${fierro?.nombre ?? ''}`"
    @cerrar="emit('cerrar')"
  >
    <div v-if="fierro" class="space-y-5">
      <section v-for="seccion in SECCIONES" :key="seccion.cual" class="space-y-2">
        <h3 class="text-sm font-semibold">{{ seccion.titulo }}</h3>
        <img
          v-if="seccion.cual === 'imagen' && fierro.imagenArchivoId"
          :src="direccionDelArchivoDeFierro(fierro, 'imagen')"
          :alt="`Marca del fierro ${fierro.nombre}`"
          class="max-h-56 w-full rounded-lg border border-tierra-200 bg-white object-contain dark:border-tierra-700"
        />
        <ArchivoProtegido
          :nombre="seccion.nombre"
          :contexto="`el fierro ${fierro.nombre}`"
          :tiene="idDelArchivoDeFierro(fierro, seccion.cual) !== null"
          :direccion="direccionDelArchivoDeFierro(fierro, seccion.cual)"
          permiso="ganaderia.fierros.editar"
          puede-subir
          se-puede-quitar
          :enviando="enCurso === seccion.cual"
          @subir="emit('subir', seccion.cual, $event)"
          @quitar="emit('quitar', seccion.cual)"
        />
      </section>
    </div>
  </VentanaModal>
</template>
