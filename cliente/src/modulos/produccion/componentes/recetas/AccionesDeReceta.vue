<script setup lang="ts">
import { Pencil, Power, Repeat, Send, Trash2 } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { Receta } from '../../servicios/recetas.api';

/** Los botones de la ficha, según los permisos y el estado de la receta. */
const props = defineProps<{ receta: Receta; conBorrador: boolean }>();
const emit = defineEmits<{ publicar: []; cambiarForma: []; cambiarEstado: []; eliminar: [] }>();
const router = useRouter();
const editar = () => router.push({ name: 'produccion.recetas.editar', params: { recetaId: props.receta.id } });
</script>

<template>
  <template v-if="receta.activa">
    <span v-if="conBorrador" v-permiso="'produccion.recetas.publicar'" class="contents">
      <BotonBase :icono="Send" @click="emit('publicar')">Poner en uso</BotonBase>
    </span>
    <span v-permiso="'produccion.recetas.editar'" class="contents">
      <BotonBase variante="secundario" :icono="Pencil" @click="editar">Editar</BotonBase>
      <BotonBase v-if="receta.rinde !== 'varios'" variante="fantasma" :icono="Repeat" @click="emit('cambiarForma')">
        Cambiar la forma de hacerlo
      </BotonBase>
    </span>
  </template>
  <span v-permiso="'produccion.recetas.editar'" class="contents">
    <BotonBase variante="fantasma" :icono="Power" @click="emit('cambiarEstado')">
      {{ receta.activa ? 'Inactivar' : 'Reactivar' }}
    </BotonBase>
  </span>
  <span v-permiso="'produccion.recetas.eliminar'" class="contents">
    <BotonBase variante="fantasma" :icono="Trash2" @click="emit('eliminar')">Eliminar</BotonBase>
  </span>
</template>
