<script setup lang="ts">
import { HandCoins, Printer, RefreshCw } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import HojaDelRecibo from '../componentes/cobros/HojaDelRecibo.vue';
import { usarReimpresion } from '../composables/cobros/usar-reimpresion';
import { usarReciboDeCobro } from '../composables/cobros/usar-ficha-de-cobro';

/** El recibo de cobro listo para imprimir: original para el cliente y copia para la empresa, una hoja cada una. */
const props = defineProps<{ id: string }>();
const reimpresion = usarReimpresion();
const { recibo, empresa, cargando, fallo, cargar, imprimir } = usarReciboDeCobro(() => props.id);
const hojas = ['ORIGINAL: CLIENTE', 'COPIA: EMPRESA'];
const volver = {
  texto: 'Volver al cobro',
  ruta: { name: 'cuentas-por-cobrar.cobros.ficha', params: { id: props.id } },
};
</script>

<template>
  <div v-if="recibo" class="space-y-4">
    <div class="print:hidden">
      <EncabezadoPagina
        :titulo="`Imprimir el recibo ${recibo.numeroImpreso ?? ''}`"
        descripcion="Se imprimen dos hojas: el original para el cliente y la copia para la empresa."
        :volver="volver"
      >
        <BotonBase :icono="Printer" @click="imprimir">Imprimir</BotonBase>
      </EncabezadoPagina>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Esta es la vista previa. Imprimir el recibo no cambia nada en el sistema y puede hacerlo las veces que necesite.
      </p>
    </div>
    <div class="space-y-6 print:space-y-0">
      <HojaDelRecibo
        v-for="hoja in hojas"
        :key="hoja"
        :recibo="recibo"
        :empresa="empresa"
        :rotulo="hoja"
        :reimpresion="reimpresion"
        class="print:break-after-page print:last:break-after-auto"
      />
    </div>
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500 print:hidden" role="status">Preparando el recibo…</p>
  <div v-else class="space-y-4 print:hidden">
    <EncabezadoPagina titulo="Imprimir el recibo" :volver="volver" />
    <EstadoVacio
      v-if="fallo"
      :icono="RefreshCw"
      titulo="No se pudo traer el recibo"
      descripcion="Revise su conexión e inténtelo de nuevo."
    >
      <BotonBase variante="secundario" @click="cargar">Reintentar</BotonBase>
    </EstadoVacio>
    <EstadoVacio
      v-else
      :icono="HandCoins"
      titulo="No se encontró este recibo"
      descripcion="Puede que el enlace no corresponda a un cobro o que usted no tenga permiso para verlo."
    />
  </div>
</template>
