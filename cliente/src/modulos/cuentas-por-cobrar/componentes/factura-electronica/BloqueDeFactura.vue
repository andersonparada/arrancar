<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { detallesDeLaVentaCertificada } from '../../composables/factura-electronica/detalles-de-la-venta-certificada';
import {
  estadoDeLaAnulacion,
  insigniaDeLaFicha,
  seEsperaALaSat,
} from '../../composables/factura-electronica/anulacion-certificada';
import { ofreceConstancia } from '../../composables/factura-electronica/mensajes-de-factura';
import { usarEsperaDeLaAnulacion } from '../../composables/factura-electronica/usar-espera-de-la-anulacion';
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
  /** Vuelve a leer la venta sin quitar la ficha de la pantalla. */
  refrescar: () => Promise<void>;
}>();
defineEmits<{ anular: [] }>();
const sesion = usarSesion();
const factura = computed(() => props.venta.facturaElectronica!);
const insignia = computed(() => insigniaDeLaFicha({ ...props.venta, facturaElectronica: factura.value }));
const anulacion = computed(() => estadoDeLaAnulacion(props.venta));
usarEsperaDeLaAnulacion(
  () => seEsperaALaSat(factura.value),
  () => props.refrescar(),
);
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
      <p v-if="anulacion" role="status" class="text-sm font-medium break-words">{{ anulacion }}</p>
      <RouterLink
        v-if="seEsperaALaSat(factura) && sesion.puede('facturacion-fel.solicitudes.ver')"
        class="block text-sm font-medium underline underline-offset-2"
        :to="{ name: 'facturacion-fel.por-certificar' }"
      >
        ¿Tarda? Véala en Facturas por certificar
      </RouterLink>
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
