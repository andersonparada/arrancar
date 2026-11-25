<script setup lang="ts">
import AvisoDeAprobacion from '../solicitudes/AvisoDeAprobacion.vue';
import type { DetallesDeAprobacion } from '../../composables/solicitudes/edicion-de-solicitud';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { SugerenciaDeMovimiento } from '../../servicios/sugerencias.api';
import type { EdicionDeCheque } from '../../composables/cheques/edicion-de-cheque';
import CamposDeCheque from './CamposDeCheque.vue';

defineProps<{
  /** Lo que respondió el servidor si el pago necesita aprobación; `null` si no. */
  aprobacion: DetallesDeAprobacion | null;
  errores: Record<string, string>;
  enviando: boolean;
  referencias: { cuentaBancariaId: OpcionDeRegistro[] };
  opcionesDeCheque: OpcionDeRegistro[];
  opcionesDeConcepto: OpcionDeRegistro[];
  sugerencia: SugerenciaDeMovimiento | null;
}>();
const emit = defineEmits<{ cerrar: []; guardar: []; solicitar: [] }>();
const edicion = defineModel<EdicionDeCheque>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Emitir cheque" @cerrar="emit('cerrar')">
    <form id="form-cheque" @submit.prevent="aprobacion ? emit('solicitar') : emit('guardar')">
      <CamposDeCheque
        v-model="edicion"
        :errores="errores"
        :referencias="referencias"
        :opciones-de-cheque="opcionesDeCheque"
        :opciones-de-concepto="opcionesDeConcepto"
        :sugerencia="sugerencia"
      />
      <AvisoDeAprobacion v-if="aprobacion" :detalles="aprobacion" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-cheque" :cargando="enviando">
        {{ aprobacion ? 'Enviar como solicitud' : 'Guardar' }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
