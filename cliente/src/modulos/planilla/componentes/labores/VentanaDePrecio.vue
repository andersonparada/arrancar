<script setup lang="ts">
import { useId } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDePrecio } from '../../composables/labores/edicion-de-precio';
import type { AvisoDePrecio } from '../../servicios/labores.tipos';
import CamposDePrecio from './CamposDePrecio.vue';

/** Pone un precio. Después de guardarlo, si el servidor advierte algo, se queda para que se lea. */
defineProps<{
  fincas: { valor: string | null; texto: string }[];
  errores: Record<string, string>;
  mensaje: string | null;
  pideMotivo: boolean;
  resumen: string | null;
  avisos: AvisoDePrecio[];
  enviando: boolean;
}>();
const edicion = defineModel<EdicionDePrecio | null>({ required: true });
const emit = defineEmits<{ guardar: []; cerrar: [] }>();
const formulario = useId();
</script>

<template>
  <VentanaModal
    :abierta="!!edicion"
    :titulo="avisos.length ? 'Precio guardado' : 'Poner precio'"
    @cerrar="emit('cerrar')"
  >
    <ul v-if="avisos.length" class="space-y-3" role="alert">
      <li v-for="aviso in avisos" :key="aviso.codigo + aviso.mensaje" class="rounded-lg bg-trigo-300/30 p-3 text-sm">
        {{ aviso.mensaje }}
      </li>
    </ul>
    <form v-else-if="edicion" :id="formulario" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="font-medium">{{ edicion.labor }}</p>
      <CamposDePrecio v-model="edicion" :fincas="fincas" :errores="errores" :pide-motivo="pideMotivo" />
      <p v-if="resumen" class="text-sm text-tierra-600 dark:text-tierra-300" aria-live="polite">{{ resumen }}</p>
      <p
        v-if="mensaje"
        class="rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200"
        role="alert"
      >
        {{ mensaje }}
      </p>
    </form>
    <template #pie>
      <BotonBase v-if="avisos.length" @click="emit('cerrar')">Entendido</BotonBase>
      <template v-else>
        <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
        <BotonBase tipo="submit" :form="formulario" :cargando="enviando">Guardar precio</BotonBase>
      </template>
    </template>
  </VentanaModal>
</template>
