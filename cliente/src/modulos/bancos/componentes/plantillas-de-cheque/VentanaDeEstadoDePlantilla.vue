<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import {
  ADVERTENCIA_DEL_MOTIVO,
  LIMITES,
  TITULOS_DE_ESTADO,
  type AccionDeEstado,
} from '../../composables/plantillas-de-cheque/historia-de-plantillas';

/**
 * Confirma inactivar, reactivar o volver a la de fábrica una base: resume lo que va a pasar con quienes la usan y pide el
 * motivo, que leen todas las cuentas (S-10).
 */
defineProps<{
  abierta: boolean;
  accion: AccionDeEstado;
  resumen: string;
  errores: Record<string, string>;
  enviando: boolean;
}>();
const emit = defineEmits<{ cerrar: []; confirmar: [] }>();
const motivo = defineModel<string>('motivo', { required: true });
</script>

<template>
  <VentanaModal :abierta="abierta" :titulo="TITULOS_DE_ESTADO[accion].titulo" @cerrar="emit('cerrar')">
    <form id="form-estado-de-plantilla" class="space-y-4" @submit.prevent="emit('confirmar')">
      <p class="text-sm text-tierra-700 dark:text-tierra-200">{{ resumen }}</p>
      <CampoTexto
        v-model="motivo"
        etiqueta="Motivo"
        multilinea
        requerido
        contar
        :longitud-maxima="LIMITES.motivo"
        :ayuda="ADVERTENCIA_DEL_MOTIVO"
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase
        tipo="submit"
        form="form-estado-de-plantilla"
        :variante="accion === 'inactivar' ? 'peligro' : 'primario'"
        :cargando="enviando"
      >
        {{ TITULOS_DE_ESTADO[accion].boton }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
