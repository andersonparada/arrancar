<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  avisosDeLoElegido,
  pideExcepcion,
  totalDelPago,
  type EdicionDePagoDeRetencion,
} from '../../composables/retenciones/edicion-de-pago-de-retencion';
import type { usarMediosDePago } from '../../composables/pagos/usar-medios-de-pago';
import type { DestinoDeRetencion } from '../../servicios/retenciones.tipos';
import AvisosDelPago from '../pagos/AvisosDelPago.vue';
import CamposDeSalida from './CamposDeSalida.vue';
import PeriodosDelPago from './PeriodosDelPago.vue';

/** Pagar lo retenido. A quién va lo dice el servidor: aquí no se escribe. */
defineProps<{
  destino: DestinoDeRetencion | null;
  /** No se pudo revisar: no hay que seguir esperando. */
  fallo: boolean;
  medios: ReturnType<typeof usarMediosDePago>;
  errores: Record<string, string>;
  enviando: boolean;
  /** Sin Bancos y con Contabilidad, la caja queda debiendo hasta que se pase al banco. */
  avisoDeCaja: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDePagoDeRetencion>({ required: true });
const total = computed(() => totalDelPago(edicion.value));
const avisos = computed(() => avisosDeLoElegido(edicion.value));
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Pagar lo retenido" ancha @cerrar="emit('cerrar')">
    <form id="form-pago-retencion" class="space-y-4" @submit.prevent="emit('guardar')">
      <div class="rounded-xl bg-tierra-100 p-3 text-sm dark:bg-tierra-800" aria-live="polite">
        <p v-if="fallo" role="alert">No se pudo saber a quién se entrega. Cierre y vuelva a abrir.</p>
        <p v-else-if="!destino" role="status">Buscando a quién se entrega…</p>
        <p v-else class="wrap-break-word">
          Se entrega a <strong>{{ destino.receptor }}</strong>
          <template v-if="destino.cuentaDeEntrega">, cuenta {{ destino.cuentaDeEntrega }}</template>
        </p>
        <p class="text-lg font-semibold tabular-nums">{{ total === null ? '—' : formatearMonto(total) }}</p>
      </div>
      <PeriodosDelPago v-model="edicion" />
      <p v-if="errores.elegidas" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ errores.elegidas }}</p>
      <AvisosDelPago :avisos="avisos" titulo="Antes de entregar" />
      <CampoTexto
        v-if="pideExcepcion(edicion)"
        v-model="edicion.motivoDeSeparacion"
        etiqueta="Por qué lo paga usted"
        multilinea
        requerido
        :longitud-maxima="300"
        ayuda="Usted registró la orden o aprobó la planilla: queda anotada la excepción."
        :error="errores.motivoDeSeparacion"
      />
      <CamposDeSalida v-model="edicion" :medios="medios" :errores="errores" />
      <p v-if="avisoDeCaja" class="text-sm text-tierra-600 dark:text-tierra-300">
        La caja puede quedar acreedora hasta que el contador registre de dónde salió el dinero.
      </p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-pago-retencion" :cargando="enviando" :disabled="!destino"> Pagar </BotonBase>
    </template>
  </VentanaModal>
</template>
