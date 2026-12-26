<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import VentanaDeAnulacionDePago from '../componentes/pagos/VentanaDeAnulacionDePago.vue';
import AvisosDelPago from '../componentes/pagos/AvisosDelPago.vue';
import SenalesDelPago from '../componentes/retenciones/SenalesDelPago.vue';
import VentanaDeComprobante from '../componentes/retenciones/VentanaDeComprobante.vue';
import { numeroDelPago } from '../composables/orden/numero-del-pago';
import { detallesDelPago } from '../composables/retenciones/detalles-del-pago';
import { usarRutaAnterior } from '../composables/retenciones/usar-volver';
import { volverDelPago } from '../composables/retenciones/volver';
import { usarFichaDePagoDeRetencion } from '../composables/retenciones/usar-ficha-de-pago-de-retencion';

const props = defineProps<{ pagoId: string }>();
const { pago, cargando, editable, avisos, anulacion, comprobante, consecuencias } = usarFichaDePagoDeRetencion(
  props.pagoId,
);
const volver = volverDelPago(usarRutaAnterior(), usarSesion().puede('planilla.descuentos.ver'));
</script>

<template>
  <p v-if="cargando && !pago" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <FichaNoEncontrada v-else-if="!pago" titulo="Pago" :volver="volver" />
  <div v-else class="space-y-4">
    <EncabezadoPagina :titulo="`Pago de lo retenido ${numeroDelPago(pago)}`" :volver="volver">
      <InsigniaBase v-if="pago.estado === 'anulado'" tono="rojo">Anulado</InsigniaBase>
      <span v-if="editable" v-permiso="'planilla.retenciones.pagar'" class="contents">
        <BotonBase variante="secundario" @click="comprobante.abrir(pago)">
          {{ pago.comprobanteNumero ? 'Corregir comprobante' : 'Anotar comprobante' }}
        </BotonBase>
      </span>
      <span v-if="editable" v-permiso="'planilla.retenciones.anular'" class="contents">
        <BotonBase variante="peligro" @click="anulacion.abrir">Anular pago</BotonBase>
      </span>
    </EncabezadoPagina>
    <p v-if="pago.incompleto" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">
      Este pago tiene líneas que usted no ve: no se anula ni se le anota comprobante desde aquí.
    </p>
    <AvisosDelPago :avisos="avisos" />
    <DatosDelRegistro :detalles="detallesDelPago(pago)" />
    <SenalesDelPago v-if="pago.senales" :senales="pago.senales" />
    <VentanaDeAnulacionDePago
      v-model="anulacion.edicion.value"
      titulo="Anular el pago"
      :consecuencias="consecuencias"
      :errores="anulacion.errores.value"
      :enviando="anulacion.enviando.value"
      @cerrar="anulacion.cerrar"
      @guardar="anulacion.guardar"
    />
    <VentanaDeComprobante
      v-model="comprobante.edicion.value"
      :errores="comprobante.errores.value"
      :enviando="comprobante.enviando.value"
      @cerrar="comprobante.cerrar"
      @guardar="comprobante.guardar"
    />
  </div>
</template>
