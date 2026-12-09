<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { marcaDeDiasVacios, type EdicionDeCondiciones } from '../composables/condiciones-de-credito';
import { AYUDA_DE_DIAS_DE_CREDITO, AYUDA_DEL_LIMITE_DE_CREDITO } from '../textos';

/** Cambiar los días y el límite de crédito del cliente en la empresa activa. */
defineProps<{ mesesPorOmision: number | null; errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeCondiciones>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Condiciones de crédito" @cerrar="emit('cerrar')">
    <form id="form-condiciones" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <CampoTexto
        v-model="edicion.diasDeCredito"
        etiqueta="Días de crédito"
        tipo="number"
        :placeholder="marcaDeDiasVacios(mesesPorOmision)"
        :ayuda="AYUDA_DE_DIAS_DE_CREDITO"
        :error="errores.diasDeCredito"
      />
      <CampoTexto
        v-model="edicion.limiteDeCredito"
        etiqueta="Límite de crédito"
        tipo="text"
        modo-de-entrada="decimal"
        :ayuda="AYUDA_DEL_LIMITE_DE_CREDITO"
        :error="errores.limiteDeCredito"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-condiciones" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
