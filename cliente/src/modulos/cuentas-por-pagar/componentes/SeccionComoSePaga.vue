<script setup lang="ts">
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { usarNuevoPago } from '../composables/pagos/usar-nuevo-pago';
import CamposDelPago from './CamposDelPago.vue';
import MedioDePago from './MedioDePago.vue';
import TipoDeCambioDelPago from './TipoDeCambioDelPago.vue';

/** «Cómo se paga» de la pantalla de pago: el medio, el tipo de cambio si se cruzan monedas, la fecha y las notas. */
const props = defineProps<{ pago: ReturnType<typeof usarNuevoPago> }>();
const pago = props.pago;
const edicion = pago.edicion;
</script>

<template>
  <TarjetaBase class="space-y-4">
    <h2 class="font-semibold">Cómo se paga</h2>
    <MedioDePago
      v-model="pago.edicion"
      v-model:filtro-de-notas="pago.filtroDeNotas"
      :medios="pago.medios.value"
      :notas="pago.notasDeLaMoneda.value"
      :cuentas-de-notas="pago.cuentasDeNotas.value"
      :notas-al-tope="pago.notasAlTope.value"
      :cargando-notas="pago.cargandoNotas.value"
      :errores="pago.errores.value"
      :cargando="pago.cargandoCatalogos.value"
      :beneficiario="pago.datos.value?.beneficiario ?? null"
      :cheques="pago.cheques.value"
      :cargando-cheques="pago.cargandoCheques.value"
      :error-de-cheques="pago.errorDeCheques.value"
      :total="pago.total.value"
      :moneda-de-la-deuda="pago.moneda.monedaDeLosCargos.value"
      @reintentar-cheques="pago.recargarCheques"
    />
    <TipoDeCambioDelPago
      v-model:tipo="edicion.tipoDeCambio"
      v-model:confirmar-tipo-anterior="edicion.confirmarTipoAnterior"
      :caso="pago.moneda.casoDeMoneda.value"
      :moneda="pago.moneda.monedaExtranjera.value"
      :fecha="pago.fechaFija.value || edicion.fecha"
      :error="pago.errores.value.tipoDeCambio"
      :equivalente="pago.moneda.equivalente.value"
    />
    <CamposDelPago
      v-model="pago.edicion"
      :errores="pago.errores.value"
      :maximo="pago.fechaMaxima.value"
      :fecha-fija="pago.fechaFija.value"
      :ayuda-de-la-fecha="pago.ayudaDeLaFecha.value"
    />
  </TarjetaBase>
</template>
