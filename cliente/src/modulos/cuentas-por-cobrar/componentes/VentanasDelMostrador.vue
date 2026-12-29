<script setup lang="ts">
import { computed } from 'vue';
import type { Credenciales, DatosDelCobro } from '../composables/usar-cobro';
import type { DescuentoEnEdicion, LineaDelCarrito } from '../composables/edicion-de-venta';
import type { MedioParaCobrar } from '../composables/edicion-de-cobro';
import type { AccionAAutorizar } from '../servicios/autorizaciones.api';
import type { PermisosDeVenta } from '../composables/ventas/condicion-de-venta';
import type { CredencialesDeVencido } from '../composables/autorizacion-de-vencido';
import type { SalidaConVencidos } from '../servicios/lotes-vencidos.api';
import { detalleDeRebajas } from '../composables/detalle-de-rebajas';
import VentanaDeAutorizacion from './VentanaDeAutorizacion.vue';
import VentanaDeLoteVencido from './VentanaDeLoteVencido.vue';
import VentanaDeCobro from './VentanaDeCobro.vue';
import VentanaDeDescuento from './VentanaDeDescuento.vue';
import VentanaDeOpciones from './VentanaDeOpciones.vue';
import type { usarPreguntaDeOpciones } from '../composables/usar-pregunta-de-opciones';

/**
 * Las ventanas del mostrador: cobrar, el descuento de una línea, la autorización de un encargado y lo que se elige de lo
 * que se hace al momento.
 */
const props = defineProps<{
  lineas: LineaDelCarrito[];
  totalEnCentavos: number;
  medios: MedioParaCobrar[];
  opciones: ReturnType<typeof usarPreguntaDeOpciones>;
  soloEfectivo?: boolean;
  motivoPedido: boolean;
  certificador?: boolean;
  cobrando: boolean;
  permisos: PermisosDeVenta;
  problemaSinPedido: string | null;
  autorizacion: AccionAAutorizar | null;
  montoAutorizado: string;
  cajaId: string | null;
  /** Lo que se vendería, cuando lo que se pide es autorizar un lote vencido. */
  salidaConVencidos: SalidaConVencidos | null;
  autorizando: boolean;
  erroresDeAutorizacion: Record<string, string>;
}>();
const cobroAbierto = defineModel<boolean>('cobroAbierto', { required: true });
const esPedido = defineModel<boolean>('esPedido', { required: true });
/** El producto de la línea cuyo descuento se edita. */
const productoConDescuento = defineModel<string | null>('productoConDescuento', { required: true });
const emit = defineEmits<{
  cobrar: [datos: DatosDelCobro];
  autorizar: [credenciales: Credenciales];
  autorizarLoteVencido: [credenciales: CredencialesDeVencido];
  cancelarAutorizacion: [];
  descontar: [productoId: string, descuento: DescuentoEnEdicion | null];
}>();

const lineaConDescuento = computed(
  () => props.lineas.find((linea) => linea.productoId === productoConDescuento.value) ?? null,
);

function descontar(descuento: DescuentoEnEdicion | null): void {
  if (productoConDescuento.value) emit('descontar', productoConDescuento.value, descuento);
  productoConDescuento.value = null;
}
</script>

<template>
  <VentanaDeCobro
    v-model:es-pedido="esPedido"
    :con-lotes="lineas.some((linea) => !!linea.lotes?.length)"
    :abierta="cobroAbierto"
    :total-en-centavos="totalEnCentavos"
    :medios="medios"
    :solo-efectivo="soloEfectivo"
    :motivo-pedido="motivoPedido"
    :certificador="certificador"
    :cobrando="cobrando"
    :permisos="permisos"
    :problema-sin-pedido="problemaSinPedido"
    @cobrar="emit('cobrar', $event)"
    @cerrar="cobroAbierto = false"
  />
  <VentanaDeOpciones :pregunta="opciones.pregunta.value" @confirmar="opciones.confirmar" @cerrar="opciones.cancelar" />
  <VentanaDeDescuento :linea="lineaConDescuento" @guardar="descontar" @cerrar="productoConDescuento = null" />
  <VentanaDeAutorizacion
    :accion="autorizacion === 'vender_lote_vencido' ? null : autorizacion"
    :monto="montoAutorizado"
    :rebajas="autorizacion === 'descuento' ? detalleDeRebajas(lineas) : []"
    :caja-id="cajaId"
    :enviando="autorizando"
    :errores="erroresDeAutorizacion"
    @autorizar="emit('autorizar', $event)"
    @cerrar="emit('cancelarAutorizacion')"
  />
  <VentanaDeLoteVencido
    :salida="salidaConVencidos"
    :enviando="autorizando"
    :errores="erroresDeAutorizacion"
    @autorizar="emit('autorizarLoteVencido', $event)"
    @cerrar="emit('cancelarAutorizacion')"
  />
</template>
