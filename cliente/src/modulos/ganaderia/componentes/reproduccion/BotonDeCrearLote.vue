<script setup lang="ts">
import { ref } from 'vue';
import { Plus } from 'lucide-vue-next';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { EdicionDeLote } from '../../composables/lotes/edicion-de-lote';
import type { Lote } from '../../servicios/lotes.api';
import VentanaDeLoteNuevo from './VentanaDeLoteNuevo.vue';

/** «Crear lote» sin salir de la ventana; sin permiso, dice a quién pedirlo. */
defineProps<{ inicial: Partial<EdicionDeLote> }>();
const emit = defineEmits<{ creado: [lote: Lote] }>();
const sesion = usarSesion();
const abierto = ref(false);

function alCrear(lote: Lote): void {
  abierto.value = false;
  emit('creado', lote);
}
</script>

<template>
  <div>
    <BotonBase v-if="sesion.puede('ganaderia.lotes.crear')" variante="secundario" :icono="Plus" @click="abierto = true">
      Crear lote
    </BotonBase>
    <p v-else class="text-sm text-tierra-600 dark:text-tierra-300">
      Si falta el lote, pídalo a quien maneja los lotes.
    </p>
    <VentanaDeLoteNuevo v-if="abierto" :inicial="inicial" @cerrar="abierto = false" @creado="alCrear" />
  </div>
</template>
