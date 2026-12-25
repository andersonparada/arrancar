<script setup lang="ts">
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { fechaDeHoy } from '../composables/cifras/fecha-de-hoy';
import { entradaDelMes } from '../composables/declaraciones/mes-de-declaracion';
import { usarIsrRetenido } from '../composables/declaraciones/usar-isr-retenido';
import AvisosDeDeclaraciones from '../componentes/declaraciones/AvisosDeDeclaraciones.vue';
import HistorialDePagosDeIsr from '../componentes/declaraciones/HistorialDePagosDeIsr.vue';
import ResumenDelIsr from '../componentes/declaraciones/ResumenDelIsr.vue';
import VentanaDePagoABanco from '../componentes/declaraciones/VentanaDePagoABanco.vue';
import VentanaDeAnulacionDePago from '../componentes/pagos/VentanaDeAnulacionDePago.vue';
import { VENTANAS_PLANILLA } from '../textos';

const ventana = VENTANAS_PLANILLA.isrRetenido;
const datos = usarIsrRetenido();
const { isr, pago, anulacion } = datos;
const hoy = fechaDeHoy();
const verMes = (mes: string): void => {
  datos.mes.value = entradaDelMes(mes);
  window.scrollTo({ top: 0, behavior: 'smooth' });
};
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" />
    <div class="sm:w-60">
      <CampoTexto
        v-model="datos.mes.value"
        etiqueta="Mes"
        tipo="month"
        ayuda="Por omisión, el mes pasado: el que toca pagar."
      />
    </div>
    <p v-if="datos.cargando.value && !isr" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <template v-if="isr">
      <AvisosDeDeclaraciones :avisos="isr.avisos" />
      <AvisosDeDeclaraciones :avisos="datos.avisosDelPago.value" titulo="El pago quedó hecho, pero revise esto" />
      <ResumenDelIsr :isr="isr" :acciones="datos.acciones.value" @pagar="pago.abrir" @anular="anulacion.abrir" />
    </template>
    <h2 class="pt-2 text-lg font-semibold">Pagos hechos a la SAT</h2>
    <HistorialDePagosDeIsr :pagos="datos.pagos.value" @ver="verMes" />

    <VentanaDePagoABanco
      v-model="pago.edicion.value"
      titulo="Pagar el ISR retenido a la SAT"
      explicacion="Se paga el total retenido del mes en un solo pago, a nombre de la SAT. El monto lo calcula el sistema."
      :cuentas="datos.medios.opcionesDeCuentas.value"
      :monto="datos.isr.value?.retenido"
      :errores="pago.errores.value"
      :enviando="pago.enviando.value"
      :hoy="hoy"
      @cerrar="pago.cerrar"
      @guardar="pago.guardar"
    />
    <VentanaDeAnulacionDePago
      v-model="anulacion.edicion.value"
      titulo="Anular el pago del ISR"
      :consecuencias="datos.consecuenciasDeAnular"
      :errores="anulacion.errores.value"
      :enviando="anulacion.enviando.value"
      @cerrar="anulacion.cerrar"
      @guardar="anulacion.guardar"
    />
  </div>
</template>
