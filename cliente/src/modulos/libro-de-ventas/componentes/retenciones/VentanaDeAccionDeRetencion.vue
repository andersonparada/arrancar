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
import { notasDelCambioDePeriodo } from '../../composables/retenciones/cambio-de-periodo';
import { VENTANA_DE_AJUSTE, VENTANA_DE_ANULACION_DE_RETENCION, VENTANA_DE_PERIODO } from '../../textos-de-retenciones';

/** Ajustar el monto, cambiar el período o anular una retención; todas piden el motivo y dicen qué va a pasar. */
const props = defineProps<{
  abierta: boolean;
  enviando: boolean;
  errores: Record<string, string>;
  fechaDeConstancia: string | null;
  falloDeConstancia: boolean;
}>();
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
const notas = computed(() => {
  const { retencion, accion, periodo } = edicion.value;
  if (!retencion || accion !== 'periodo') return [];
  return notasDelCambioDePeriodo(retencion, periodo, props.fechaDeConstancia);
});
const formulario = 'form-accion-de-retencion';
</script>

<template>
  <VentanaModal :abierta="props.abierta" :titulo="textos.titulo" @cerrar="emit('cerrar')">
    <form :id="formulario" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ textos.ayuda }}</p>
      <p class="rounded-lg bg-tierra-100 p-3 text-sm dark:bg-tierra-800" role="status">
        {{ resumenDeAccion(edicion, props.fechaDeConstancia) }}
      </p>
      <p v-if="props.falloDeConstancia" class="text-sm text-red-700 dark:text-red-400" role="alert">
        {{ VENTANA_DE_PERIODO.sinFechaDeConstancia }}
      </p>
      <CampoTexto
        v-if="edicion.accion === 'ajustar'"
        v-model="edicion.monto"
        :etiqueta="VENTANA_DE_AJUSTE.monto"
        modo-de-entrada="decimal"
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
      <ul v-if="notas.length" class="space-y-2 text-sm text-tierra-600 dark:text-tierra-300" role="status">
        <li v-for="nota in notas" :key="nota">{{ nota }}</li>
      </ul>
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
