<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { opcionesDePeriodo } from '../../composables/documentos/filtros-de-documentos';
import {
  MAXIMO_DEL_MOTIVO_DE_RETENCION,
  resumenDeAccion,
  sinMesesAnterioresALaFactura,
  type EdicionDeAccion,
} from '../../composables/retenciones/acciones-de-retencion';
import { VENTANA_DE_AJUSTE, VENTANA_DE_ANULACION_DE_RETENCION, VENTANA_DE_PERIODO } from '../../textos-de-retenciones';

/** Ajustar el monto, cambiar el período o anular una retención; todas piden el motivo y dicen qué va a pasar. */
const props = defineProps<{ abierta: boolean; enviando: boolean; errores: Record<string, string> }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeAccion>({ required: true });

const textos = computed(() => {
  if (edicion.value.accion === 'ajustar') return { ...VENTANA_DE_AJUSTE, peligro: false };
  if (edicion.value.accion === 'periodo') return { ...VENTANA_DE_PERIODO, peligro: false };
  return { ...VENTANA_DE_ANULACION_DE_RETENCION, peligro: true };
});
const periodos = computed(() =>
  sinMesesAnterioresALaFactura(
    opcionesDePeriodo(new Date(), edicion.value.periodo),
    edicion.value.retencion?.fechaDelDocumento ?? null,
  ),
);
const formulario = 'form-accion-de-retencion';
</script>

<template>
  <VentanaModal :abierta="props.abierta" :titulo="textos.titulo" @cerrar="emit('cerrar')">
    <form :id="formulario" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ textos.ayuda }}</p>
      <p class="rounded-lg bg-tierra-100 p-3 text-sm dark:bg-tierra-800" role="status">
        {{ resumenDeAccion(edicion) }}
      </p>
      <CampoTexto
        v-if="edicion.accion === 'ajustar'"
        v-model="edicion.monto"
        :etiqueta="VENTANA_DE_AJUSTE.monto"
        requerido
        sin-correccion
        placeholder="0.00"
        :error="errores.monto"
      />
      <CampoSelector
        v-if="edicion.accion === 'periodo'"
        v-model="edicion.periodo"
        :etiqueta="VENTANA_DE_PERIODO.periodo"
        requerido
        :opciones="periodos"
        :error="errores.periodo"
      />
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        requerido
        multilinea
        contar
        :longitud-maxima="MAXIMO_DEL_MOTIVO_DE_RETENCION"
        ayuda="Qué pasó, en pocas palabras. Queda guardado."
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase
        tipo="submit"
        :form="formulario"
        :variante="textos.peligro ? 'peligro' : 'primario'"
        :cargando="enviando"
      >
        {{ textos.boton }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
