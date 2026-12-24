<script setup lang="ts">
import { errorDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';

/** Abrir el turno de una caja: caja, fondo inicial y la frase de lo que va a pasar. */
defineProps<{
  abierta: boolean;
  enviando: boolean;
  opciones: OpcionDeRegistro[];
  hayCajas: boolean;
  resumen: string | null;
  errores: Record<string, string>;
}>();
const cajaId = defineModel<string | null>('cajaId', { required: true });
const fondo = defineModel<string | null>('fondo', { required: true });
const emit = defineEmits<{ cerrar: []; confirmar: [] }>();
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Abrir turno" @cerrar="emit('cerrar')">
    <p v-if="!hayCajas" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">
      No hay una caja disponible para abrir. Puede que todas tengan ya un turno abierto, que estén inactivas o que no se
      le haya asignado ninguna: pídale a quien administra las cajas que se la asigne.
    </p>
    <form v-else id="abrir-turno" class="space-y-4" @submit.prevent="emit('confirmar')">
      <CampoSelector v-model="cajaId" etiqueta="Caja" requerido :opciones="opciones" :error="errores.cajaId" />
      <CampoTexto
        v-model="fondo"
        etiqueta="Fondo inicial"
        :revisar="errorDeMonto"
        requerido
        modo-de-entrada="decimal"
        sin-correccion
        ayuda="El efectivo con el que abre la caja. Si abre sin efectivo, escriba 0."
        :error="errores.fondoInicial"
      />
      <p
        v-if="resumen"
        class="rounded-lg bg-campo-50 px-3 py-2 text-sm text-campo-800 dark:bg-campo-900 dark:text-campo-100"
        role="status"
      >
        {{ resumen }}
      </p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase v-if="hayCajas" tipo="submit" form="abrir-turno" :cargando="enviando">Abrir turno</BotonBase>
    </template>
  </VentanaModal>
</template>
