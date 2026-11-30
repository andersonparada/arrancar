<script setup lang="ts">
import AvisoDeAprobacion from '../solicitudes/AvisoDeAprobacion.vue';
import type { DetallesDeAprobacion } from '../../composables/solicitudes/edicion-de-solicitud';
import { computed } from 'vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { OPCIONES_DE_TIPO, type EdicionDeNota } from '../../composables/notas/edicion-de-nota';
import type { SugerenciaDeMovimiento } from '../../servicios/sugerencias.api';
import CamposDeNota from './CamposDeNota.vue';

defineProps<{
  /** Lo que respondió el servidor si el pago necesita aprobación; `null` si no. */
  aprobacion: DetallesDeAprobacion | null;
  errores: Record<string, string>;
  enviando: boolean;
  referencias: Record<'cuentaBancariaId', OpcionDeRegistro[]>;
  opcionesDeConcepto: OpcionDeRegistro[];
  pideIntereses: boolean;
  sugerencia: SugerenciaDeMovimiento | null;
}>();
const emit = defineEmits<{ cerrar: []; guardar: []; solicitar: [] }>();
const edicion = defineModel<EdicionDeNota>({ required: true });

/** "Corregir nota", o "Nueva nota de crédito/débito" según el tipo elegido en el encabezado. */
const titulo = computed(() =>
  edicion.value.id ? 'Corregir nota' : `Nueva ${OPCIONES_DE_TIPO[edicion.value.tipo].toLowerCase()}`,
);
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" :titulo="titulo" @cerrar="emit('cerrar')">
    <form id="form-nota" @submit.prevent="aprobacion ? emit('solicitar') : emit('guardar')">
      <CamposDeNota
        v-model="edicion"
        :errores="errores"
        :referencias="referencias"
        :opciones-de-concepto="opcionesDeConcepto"
        :pide-intereses="pideIntereses"
        :sugerencia="sugerencia"
      />
      <AvisoDeAprobacion v-if="aprobacion" :detalles="aprobacion" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-nota" :cargando="enviando">
        {{ aprobacion ? 'Enviar como solicitud' : 'Guardar' }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
