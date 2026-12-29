<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { vueltoTotal, type MedioParaCobrar } from '../composables/edicion-de-cobro';
import type { DatosDelCobro } from '../composables/usar-cobro';
import {
  condicionesDisponibles,
  exigeElTotal,
  llevaPagos,
  necesitaCliente,
  resumenDeLaCondicion,
  textoDelBoton,
  type PermisosDeVenta,
} from '../composables/ventas/condicion-de-venta';
import { usarClienteNuevo } from '../composables/venta-con-factura/usar-cliente-nuevo';
import { usarFormularioDeCobro } from '../composables/ventas/usar-formulario-de-cobro';
import AnticipoDelCobro from './cobros/AnticipoDelCobro.vue';
import VentanaDeClienteNuevo from './venta-con-factura/VentanaDeClienteNuevo.vue';
import ClienteDeLaVenta from './ventas/ClienteDeLaVenta.vue';
import CondicionDeLaVenta from './ventas/CondicionDeLaVenta.vue';
import MotivoDeControl from './ventas/MotivoDeControl.vue';
import ReceptorEnElCobro from './factura-electronica/ReceptorEnElCobro.vue';
import PagosDeLaVenta from './ventas/PagosDeLaVenta.vue';

/**
 * Cómo se cobra: por omisión un solo pago en efectivo por el total, de contado y sin cliente, para cobrar con un toque.
 * El cliente, el crédito, el mixto y el pedido se eligen solo cuando hacen falta.
 */
const props = defineProps<{
  abierta: boolean;
  totalEnCentavos: number;
  medios: MedioParaCobrar[];
  soloEfectivo?: boolean;
  motivoPedido: boolean;
  cobrando: boolean;
  permisos: PermisosDeVenta;
  problemaSinPedido: string | null;
  conLotes?: boolean;
  /** La forma elegida pide factura electrónica. */
  certificador?: boolean;
}>();
const esPedido = defineModel<boolean>('esPedido', { required: true });
const emit = defineEmits<{ cobrar: [datos: DatosDelCobro]; cerrar: [] }>();

const formulario = usarFormularioDeCobro({
  abierta: () => props.abierta,
  total: () => props.totalEnCentavos,
  medios: () => props.medios,
  motivoPedido: () => props.motivoPedido,
  esPedido,
  condicionInicial: () => condicionesDisponibles(props.permisos)[0]!,
  problemaSinPedido: () => props.problemaSinPedido,
  certificador: () => !!props.certificador,
});
const { nombreEnFactura } = formulario;
const { eleccion, anticipo, cliente, filas, motivo, motivoTexto, cuenta, pideAnticipo, problema } = formulario;
// El comprador que falta se registra sin salir de la venta y queda elegido; lo escrito en el cobro no se toca.
const nuevo = usarClienteNuevo(cliente.elegir);
const { puede: puedeRegistrar, edicion: clienteNuevo, enviando: registrando, errores: erroresDelNuevo } = nuevo;
const enMonto = (centavos: number) => formatearMonto(centavosATexto(Math.abs(centavos)));
const resumen = computed(() => resumenDeLaCondicion(cuenta.value, enMonto));
const boton = computed(() => {
  const { pagado, porRevisar } = cuenta.value;
  return textoDelBoton(eleccion.value, pagado, porRevisar ? null : enMonto(pagado));
});
/** En el celular el vuelto queda bajo los botones: se repite junto a ellos, para decirlo antes de cobrar. */
const vuelto = computed(() => (llevaPagos(eleccion.value) ? vueltoTotal(filas.pagos.value, props.medios) : null));
const cobrar = () => !problema.value && emit('cobrar', formulario.datos());
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Cobrar" @cerrar="emit('cerrar')">
    <form id="formulario-de-cobro" class="space-y-4" @submit.prevent="cobrar">
      <p class="text-3xl font-bold tabular-nums" aria-live="polite">{{ enMonto(totalEnCentavos) }}</p>
      <MotivoDeControl
        v-if="motivoPedido"
        v-model:motivo="motivo"
        v-model:texto="motivoTexto"
        :es-pedido="eleccion.esPedido"
      />
      <ClienteDeLaVenta
        v-model:buscador="cliente.buscador.value"
        v-model:texto="cliente.busqueda.texto.value"
        :cliente="cliente.cliente.value"
        :obligatorio="necesitaCliente(eleccion)"
        :resultados="cliente.busqueda.resultados.value"
        :buscando="cliente.busqueda.buscando.value"
        :buscado="cliente.busqueda.buscado.value"
        :credito="cliente.credito.value"
        :fallo-de-credito="cliente.fallo.value"
        :puede-registrar="puedeRegistrar"
        @elegir="cliente.elegir"
        @registrar="nuevo.abrir(cliente.busqueda.texto.value)"
      />
      <ReceptorEnElCobro v-if="certificador && !cliente.cliente.value" v-model="nombreEnFactura" />
      <CondicionDeLaVenta v-model="eleccion" :permisos="permisos" :con-lotes="conLotes" />
      <PagosDeLaVenta
        v-if="llevaPagos(eleccion)"
        v-model="filas.pagos.value"
        :medios="medios"
        :solo-efectivo="soloEfectivo"
        :tope="totalEnCentavos"
        :pagado="filas.pagado.value"
        :exacto="exigeElTotal(eleccion)"
        @agregar="filas.agregar"
      />
      <AnticipoDelCobro
        v-if="pideAnticipo"
        v-model="anticipo"
        :errores="{}"
        explicacion="Lo que paga hoy queda a su favor y se aplica al entregar. Diga de qué es."
      />
      <ul v-if="resumen.length > 0" class="rounded-lg bg-tierra-100 p-3 text-sm dark:bg-tierra-800" role="status">
        <li v-for="frase in resumen" :key="frase">{{ frase }}</li>
      </ul>
      <p v-if="problema" role="alert" class="text-sm text-red-700 dark:text-red-400">{{ problema }}</p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Volver a la venta</BotonBase>
      <BotonBase tipo="submit" form="formulario-de-cobro" :cargando="cobrando" :deshabilitado="!!problema">
        {{ boton }}
      </BotonBase>
      <!-- En el celular el motivo queda bajo los botones; arriba ya se anuncia, aquí solo se ve. -->
      <p v-if="problema" class="text-center text-sm text-red-700 sm:hidden dark:text-red-400" aria-hidden="true">
        {{ problema }}
      </p>
      <p v-if="vuelto !== null" class="text-center text-xl font-bold tabular-nums sm:hidden">
        Vuelto: {{ enMonto(vuelto) }}
      </p>
    </template>
  </VentanaModal>
  <VentanaDeClienteNuevo
    v-model="clienteNuevo"
    :errores="erroresDelNuevo"
    :enviando="registrando"
    @cerrar="nuevo.cerrar"
    @guardar="nuevo.guardar"
  />
</template>
