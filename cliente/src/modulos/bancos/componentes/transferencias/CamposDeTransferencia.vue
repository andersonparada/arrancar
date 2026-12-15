<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { TEXTOS_DE_TARJETA } from '../../textos-de-tarjeta';
import AvisoDeFecha from '../comunes/AvisoDeFecha.vue';
import MontosDeTransferencia from './MontosDeTransferencia.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { MovimientoDeTarjeta } from '../../composables/transferencias/concepto-de-transferencia';
import type { EdicionDeTransferencia } from '../../composables/transferencias/edicion-de-transferencia';

/** Los campos de la transferencia: origen, destino (sin la cuenta de origen), fecha, monto, referencia y observaciones. */
defineProps<{
  errores: Record<string, string>;
  referencias: Record<'cuentaOrigenId' | 'cuentaDestinoId' | 'conceptoId', OpcionDeRegistro[]>;
  /** Si una cuenta es tarjeta: pago o adelanto, y la actividad del concepto elegido en el flujo de efectivo. */
  concepto: {
    movimiento: MovimientoDeTarjeta | null;
    actividad: string | null;
    /** Si el usuario puede elegir el concepto; si no, se aplica el propuesto. */
    elegible: boolean;
    propuesto: string | null;
  };
}>();
const edicion = defineModel<EdicionDeTransferencia>({ required: true });
</script>

<template>
  <div class="space-y-4">
    <CampoSelector
      v-model="edicion.cuentaOrigenId"
      etiqueta="Cuenta de origen"
      :opciones="referencias.cuentaOrigenId"
      requerido
      :error="errores.cuentaOrigenId"
    />
    <CampoSelector
      v-model="edicion.cuentaDestinoId"
      etiqueta="Cuenta de destino"
      :opciones="referencias.cuentaDestinoId"
      requerido
      :error="errores.cuentaDestinoId"
    />
    <p v-if="concepto.movimiento && !concepto.elegible" class="text-sm text-tierra-700">
      Se usará «{{ concepto.propuesto }}».
      <span v-if="concepto.movimiento === 'pago'" class="text-xs text-tierra-500">
        {{ TEXTOS_DE_TARJETA.conceptoDelPago.texto }}
      </span>
    </p>
    <template v-else-if="concepto.movimiento">
      <CampoSelector
        v-model="edicion.conceptoId"
        :etiqueta="
          concepto.movimiento === 'pago' ? 'Concepto del pago de la tarjeta' : 'Concepto del adelanto de efectivo'
        "
        :opciones="referencias.conceptoId"
        requerido
        :error="errores.conceptoId"
      />
      <p class="text-xs text-tierra-500">
        <template v-if="concepto.actividad">En el flujo de efectivo cuenta como {{ concepto.actividad }}. </template>
        <template v-if="concepto.movimiento === 'pago'">{{ TEXTOS_DE_TARJETA.conceptoDelPago.texto }}</template>
      </p>
    </template>
    <CampoTexto v-model="edicion.fecha" etiqueta="Fecha" tipo="date" requerido :error="errores.fecha" />
    <AvisoDeFecha :fecha="edicion.fecha" />
    <MontosDeTransferencia v-model="edicion" :cuentas="referencias.cuentaOrigenId" :errores="errores" />
    <CampoTexto
      v-model="edicion.referencia"
      etiqueta="Referencia (boleta o autorización)"
      :error="errores.referencia"
    />
    <CampoTexto v-model="edicion.observaciones" etiqueta="Observaciones" multilinea :error="errores.observaciones" />
  </div>
</template>
