<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeSalida, PedidoDeSalida } from '../../composables/salidas/edicion-de-salida';
import CamposDeSalida from '../salidas/CamposDeSalida.vue';

/** Descartar una línea: explica qué pasa, pide la causa y el concepto si hacen falta, y el motivo. */
defineProps<{
  abierta: boolean;
  texto: string;
  pedido: PedidoDeSalida;
  errores: Record<string, string>;
  cargando: boolean;
  enviando: boolean;
}>();
const emit = defineEmits<{ cerrar: []; confirmar: [] }>();
const edicion = defineModel<EdicionDeSalida>({ required: true });
const motivo = defineModel<string>('motivo', { required: true });
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Descartar línea" @cerrar="emit('cerrar')">
    <form id="form-de-descarte" class="space-y-4" novalidate @submit.prevent="emit('confirmar')">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ texto }}</p>
      <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
      <CamposDeSalida v-else v-model="edicion" :pedido="pedido" :errores="errores" />
      <CampoTexto
        v-model="motivo"
        etiqueta="Motivo"
        multilinea
        requerido
        :longitud-maxima="300"
        contar
        ayuda="Queda en la auditoría: escriba lo que necesitaría leer quien lo revise después."
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase
        tipo="submit"
        form="form-de-descarte"
        variante="peligro"
        :cargando="enviando"
        :deshabilitado="cargando"
      >
        Descartar línea
      </BotonBase>
    </template>
  </VentanaModal>
</template>
