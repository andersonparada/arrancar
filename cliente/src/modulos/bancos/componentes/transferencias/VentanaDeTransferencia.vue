<script setup lang="ts">
import AvisoDeAprobacion from '../solicitudes/AvisoDeAprobacion.vue';
import type { DetallesDeAprobacion } from '../../composables/solicitudes/edicion-de-solicitud';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeTransferencia } from '../../composables/transferencias/edicion-de-transferencia';
import CamposDeTransferencia from './CamposDeTransferencia.vue';

defineProps<{
  /** Lo que respondió el servidor si el pago necesita aprobación; `null` si no. */
  aprobacion: DetallesDeAprobacion | null;
  errores: Record<string, string>;
  enviando: boolean;
  referencias: Record<'cuentaOrigenId' | 'cuentaDestinoId', OpcionDeRegistro[]>;
}>();
const emit = defineEmits<{ cerrar: []; guardar: []; solicitar: [] }>();
const edicion = defineModel<EdicionDeTransferencia>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Nueva transferencia" @cerrar="emit('cerrar')">
    <form id="form-transferencia" @submit.prevent="aprobacion ? emit('solicitar') : emit('guardar')">
      <CamposDeTransferencia v-model="edicion" :errores="errores" :referencias="referencias" />
      <AvisoDeAprobacion v-if="aprobacion" :detalles="aprobacion" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-transferencia" :cargando="enviando">
        {{ aprobacion ? 'Enviar como solicitud' : 'Guardar' }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
