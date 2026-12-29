<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import type { EdicionDeFormaConCertificador } from '../../composables/formas/edicion-de-forma-con-certificador';
import type { ItemMarcable } from '../../composables/formas/opciones-de-forma';
import ListaDeMarcas from '../compartido/ListaDeMarcas.vue';

/** En qué cajas y con qué usuarios se ofrece; `null` cuando no se pueden leer. */
defineProps<{ cajas: ItemMarcable[] | null; usuarios: ItemMarcable[] | null }>();
const edicion = defineModel<EdicionDeFormaConCertificador>({ required: true });
</script>

<template>
  <div class="space-y-4">
    <CampoInterruptor
      v-model="edicion.aplicaATodasLasCajas"
      etiqueta="Se ofrece en todas las cajas"
      descripcion="Apáguelo para elegir en cuáles. Sin ninguna elegida, no se ofrece en ninguna."
      :deshabilitado="cajas === null"
    />
    <ListaDeMarcas
      v-if="!edicion.aplicaATodasLasCajas && cajas"
      v-model="edicion.cajas"
      titulo="Cajas donde se ofrece"
      :items="cajas"
      vacio="Todavía no hay cajas."
    />
    <CampoInterruptor
      v-model="edicion.aplicaATodosLosUsuarios"
      etiqueta="La puede usar cualquier usuario"
      descripcion="Apáguelo para elegir quiénes. Sin ninguno elegido, nadie la puede usar."
      :deshabilitado="usuarios === null"
    />
    <ListaDeMarcas
      v-if="!edicion.aplicaATodosLosUsuarios && usuarios"
      v-model="edicion.usuarios"
      titulo="Usuarios que la pueden usar"
      :items="usuarios"
      vacio="No hay usuarios con acceso a esta empresa."
    />
  </div>
</template>
