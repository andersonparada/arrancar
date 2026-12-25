<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeConteo } from '../../composables/dinero-guardado/edicion-de-conteo';
import { TEXTOS_DE_CONTEO, VENTANAS_DEL_DINERO } from '../../textos-de-dinero-guardado';
import ConteoDeEfectivo from '../ConteoDeEfectivo.vue';

/** Contar a ciegas: billetes y monedas, sin ver cuánto debería haber. */
defineProps<{ abierta: boolean; enviando: boolean; errores: Record<string, string>; total: string }>();
const edicion = defineModel<EdicionDeConteo>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
</script>

<template>
  <VentanaModal :abierta="abierta" :titulo="VENTANAS_DEL_DINERO.conteo" @cerrar="emit('cerrar')">
    <form id="form-de-conteo" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p class="text-sm" role="note">{{ TEXTOS_DE_CONTEO.aCiegas }} {{ TEXTOS_DE_CONTEO.sinCheques }}</p>
      <ConteoDeEfectivo v-model="edicion.cantidades" :error="errores.efectivo" />
      <p class="text-lg font-semibold" role="status">Usted contó {{ total }}</p>
      <CampoTexto
        v-model="edicion.contadoPor"
        etiqueta="Quién contó, si no fue usted (opcional)"
        :longitud-maxima="150"
        :error="errores.contadoPor"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-conteo" :cargando="enviando">Guardar el conteo</BotonBase>
    </template>
  </VentanaModal>
</template>
