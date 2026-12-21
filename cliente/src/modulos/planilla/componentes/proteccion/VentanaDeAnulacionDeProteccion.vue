<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeAnulacionDeProteccion } from '../../composables/proteccion/edicion-de-acciones-de-proteccion';
import AvisoSinDatosMedicos from './AvisoSinDatosMedicos.vue';

/** Anular un registro hecho por error: el registro se conserva anulado y la persona deja de figurar como protegida. */
defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeAnulacionDeProteccion>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Anular el registro" @cerrar="emit('cerrar')">
    <form id="form-anulacion-proteccion" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-700 dark:text-tierra-200">
        Se anula el registro: queda guardado como anulado, no se puede reabrir y la terminación de la relación ya no lo
        tomará en cuenta. Si todavía hay una protección real, regístrela de nuevo.
      </p>
      <AvisoSinDatosMedicos />
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo de la anulación"
        requerido
        multilinea
        contar
        :longitud-maxima="300"
        ayuda="Por ejemplo, «se registró en la persona equivocada» (10 a 300 letras)."
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" variante="peligro" form="form-anulacion-proteccion" :cargando="enviando"
        >Anular el registro</BotonBase
      >
    </template>
  </VentanaModal>
</template>
