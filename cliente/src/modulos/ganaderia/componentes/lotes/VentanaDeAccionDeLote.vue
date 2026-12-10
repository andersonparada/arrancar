<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { hoyEnIso } from '../../composables/animales/edicion-de-animal';

/**
 * La ventana común de cerrar, sacar y agregar animales de un lote: dice qué va a pasar (`resumen`), pide la fecha y,
 * con el contenido por omisión, lo propio de cada acción (por ejemplo, elegir animales).
 */
defineProps<{
  abierta: boolean;
  titulo: string;
  boton: string;
  etiquetaDeFecha: string;
  resumen: string;
  errores: Record<string, string>;
  enviando: boolean;
  deshabilitado?: boolean;
}>();
const emit = defineEmits<{ cerrar: []; confirmar: [] }>();
const fecha = defineModel<string>({ required: true });
</script>

<template>
  <VentanaModal :abierta="abierta" :titulo="titulo" ancha @cerrar="emit('cerrar')">
    <form id="form-accion-de-lote" class="space-y-4" @submit.prevent="emit('confirmar')">
      <p class="rounded-xl bg-tierra-100 p-3 text-sm dark:bg-tierra-800" role="status">{{ resumen }}</p>
      <slot />
      <CampoTexto
        v-model="fecha"
        :etiqueta="etiquetaDeFecha"
        tipo="date"
        :maximo="hoyEnIso()"
        requerido
        :error="errores.fecha"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-accion-de-lote" :cargando="enviando" :deshabilitado="deshabilitado">
        {{ boton }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
