<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { usarVentaConFactura } from '../../composables/venta-con-factura/usar-venta-con-factura';
import CuadreDeFactura from './CuadreDeFactura.vue';
import PagoDeFactura from './PagoDeFactura.vue';
import RenglonesDeFactura from './RenglonesDeFactura.vue';

/** Los renglones, el pago y el botón; con ventas ya anotadas elegidas, solo el botón. */
const props = defineProps<{ venta: ReturnType<typeof usarVentaConFactura>; sinTurno: boolean }>();
// Las referencias del composable, sueltas: así la plantilla las escribe sin tocar la prop.
const { factura, lineas, pago, problema, cobro, errores } = props.venta;
const { elegidas, enviando } = props.venta.liga;
</script>

<template>
  <TarjetaBase v-if="elegidas">
    <div class="space-y-3">
      <p v-if="problema" id="falta-en-la-factura" class="text-sm text-tierra-700 dark:text-tierra-200">
        {{ problema }}
      </p>
      <BotonBase
        tipo="submit"
        class="w-full sm:w-auto"
        :cargando="enviando"
        :deshabilitado="!!problema"
        :aria-describedby="problema ? 'falta-en-la-factura' : undefined"
      >
        Registrar la factura
      </BotonBase>
    </div>
  </TarjetaBase>
  <template v-else>
    <TarjetaBase>
      <h2 class="mb-3 font-semibold">Lo que dice la factura</h2>
      <RenglonesDeFactura
        v-model="lineas.lineas.value"
        :productos="lineas.ofrecidos.value"
        :carrito="lineas.carrito.value"
        :detalles="lineas.detalles.value"
        :elegibles="lineas.opciones"
        :errores="errores.lineas.value"
        @agregar="lineas.agregar"
        @quitar="lineas.quitar"
        v-on="{ producto: lineas.elegirProducto, lotes: lineas.cambiarLotes }"
      />
    </TarjetaBase>
    <PagoDeFactura
      v-model:condicion="factura.condicion"
      v-model:pagos="pago.pagos.value"
      :condiciones="pago.condiciones.value"
      :medios="pago.medios.value"
      :total="lineas.totales.value.total"
      :pagado="pago.pagado.value"
      :sin-salida="pago.sinSalida.value"
      :aviso-de-efectivo="pago.avisoDeEfectivo.value"
      @agregar="pago.agregar"
    />
    <TarjetaBase>
      <CuadreDeFactura
        :total-impreso="factura.total"
        :empezada="lineas.lineas.value.some((linea) => !!linea.cantidad.trim())"
        :totales="lineas.totales.value"
        :problema="sinTurno ? 'La caja no tiene turno abierto.' : problema"
        :rechazo="errores.rechazo.value"
        :enviando="cobro.cobrando.value"
      />
    </TarjetaBase>
  </template>
</template>
