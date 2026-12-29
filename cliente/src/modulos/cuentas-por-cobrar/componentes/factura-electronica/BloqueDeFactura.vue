<script setup lang="ts">
import { computed, ref } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { detallesDeLaVentaCertificada } from '../../composables/factura-electronica/detalles-de-la-venta-certificada';
import { INSIGNIAS_DE_FACTURA, ofreceConstancia } from '../../composables/factura-electronica/mensajes-de-factura';
import { usarArchivosDeFactura } from '../../composables/factura-electronica/usar-archivos-de-factura';
import { usarFacturaDeLaFicha } from '../../composables/factura-electronica/usar-factura-de-la-ficha';
import type { Venta } from '../../servicios/ventas.api';
import RenglonesDeLaVenta from '../compartido/RenglonesDeLaVenta.vue';
import AccionesDeLaFicha from './AccionesDeLaFicha.vue';
import BotonesDeFactura from './BotonesDeFactura.vue';
import ConstanciaDePago from './ConstanciaDePago.vue';
import VentanaDeCorreccion from './VentanaDeCorreccion.vue';

/** El bloque «Factura» de la ficha de una venta con factura electrónica, con la venta debajo. */
const props = defineProps<{
  venta: Venta;
  empresa: string;
  porEntregar: boolean;
  conRecibos: boolean;
  actualizar: () => Promise<void>;
}>();
defineEmits<{ anular: [] }>();
const sesion = usarSesion();
const factura = computed(() => props.venta.facturaElectronica!);
const insignia = computed(() => INSIGNIAS_DE_FACTURA[factura.value.estado]);
const { ocupado, hacer } = usarArchivosDeFactura(props.venta.id, 'ficha');
const { corrigiendo, emitiendo, enviando, errores, corregir, emitirConFechaDeHoy } = usarFacturaDeLaFicha(
  props.venta.id,
  () => props.actualizar(),
);
const conConstancia = computed(() =>
  ofreceConstancia(props.venta, factura.value, sesion.config('cuentas-por-cobrar.fel.constancia_de_pago', 'ofrecer')),
);
const constancia = ref(false);
const imprimir = () => window.print();
</script>

<template>
  <div class="space-y-4">
    <TarjetaBase class="space-y-3 print:hidden">
      <h2 class="flex flex-wrap items-center gap-2 font-semibold">
        Factura <InsigniaBase :tono="insignia.tono">{{ insignia.texto }}</InsigniaBase>
        <InsigniaBase v-if="venta.estado === 'anulada'" tono="rojo">Venta anulada</InsigniaBase>
      </h2>
      <p v-if="factura.explicacion" role="status" class="text-sm break-words">{{ factura.explicacion }}</p>
      <p v-if="factura.esDePractica" class="text-sm font-semibold">PRÁCTICA: sin validez fiscal.</p>
      <BotonesDeFactura :tiene-pdf="factura.tienePdf" :tiene-xml="factura.tieneXml" :ocupado="ocupado" @hacer="hacer" />
      <BotonBase v-if="conConstancia" variante="secundario" @click="constancia = !constancia">
        {{ constancia ? 'Ocultar la constancia' : 'Constancia de pago' }}
      </BotonBase>
    </TarjetaBase>
    <template v-if="constancia && conConstancia">
      <ConstanciaDePago :venta="venta" :empresa="empresa" />
      <p class="text-center print:hidden"><BotonBase @click="imprimir">Imprimir la constancia</BotonBase></p>
    </template>
    <AccionesDeLaFicha
      :venta-id="venta.id"
      :factura="factura"
      :por-entregar="porEntregar"
      :con-recibos="conRecibos"
      :emitiendo="emitiendo"
      @actualizar="actualizar"
      @corregir="corrigiendo = true"
      @emitir-hoy="emitirConFechaDeHoy(factura)"
      @anular="$emit('anular')"
    />
    <div class="space-y-4 print:hidden">
      <DatosDelRegistro :detalles="detallesDeLaVentaCertificada(venta, factura)" />
      <RenglonesDeLaVenta :venta="venta" />
    </div>
    <VentanaDeCorreccion
      :abierta="corrigiendo"
      :receptor="factura.receptor"
      :motivo="factura.explicacion"
      :con-fecha-de-hoy="factura.acciones.emitirConFechaDeHoy"
      :sin-cliente="!venta.clienteId"
      :enviando="enviando"
      :errores="errores"
      @corregir="corregir"
      @cerrar="corrigiendo = false"
    />
  </div>
</template>
