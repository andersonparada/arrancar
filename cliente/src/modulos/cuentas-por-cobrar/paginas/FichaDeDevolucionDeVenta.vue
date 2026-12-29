<script setup lang="ts">
import { Ban, Printer } from 'lucide-vue-next';
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import AvisosDelCobro from '../componentes/cobros/AvisosDelCobro.vue';
import ConstanciaDeDevolucionDeVenta from '../componentes/devoluciones-de-venta/ConstanciaDeDevolucionDeVenta.vue';
import VentanaDeAnularDevolucion from '../componentes/devoluciones-de-venta/VentanaDeAnularDevolucion.vue';
import VentanaDeSegundaPersona from '../componentes/VentanaDeSegundaPersona.vue';
import { avisosDeLaDevolucion } from '../composables/devoluciones-de-venta/avisos-de-la-devolucion';
import { notasDeLaDevolucion } from '../composables/devoluciones-de-venta/devolucion-certificada';
import { usarFichaDeDevolucion } from '../composables/devoluciones-de-venta/usar-ficha-de-devolucion';
import { VENTANAS_CUENTAS_POR_COBRAR as textos } from '../textos';

const props = defineProps<{ devolucionId: string }>();
const sesion = usarSesion();
const ficha = usarFichaDeDevolucion(props.devolucionId);
const { devolucion, venta, cargando, abierta } = ficha;
const volver = computed(() =>
  venta.value
    ? { texto: 'Volver a la venta', ruta: { name: 'cuentas-por-cobrar.venta', params: { ventaId: venta.value.id } } }
    : { texto: `Volver a ${textos.ventas.titulo}`, ruta: { name: 'cuentas-por-cobrar.ventas' } },
);
const imprimir = () => window.print();
</script>

<template>
  <p v-if="cargando" role="status" class="py-10 text-center text-tierra-600 dark:text-tierra-300">Cargando…</p>
  <div v-else-if="devolucion && venta" class="space-y-4">
    <EncabezadoPagina class="print:hidden" :titulo="textos.venta.devolucion" :volver="volver" />
    <AvisosDelCobro class="print:hidden" :avisos="avisosDeLaDevolucion(props.devolucionId)" />
    <p v-for="nota in notasDeLaDevolucion(devolucion)" :key="nota" class="text-sm print:hidden" role="note">
      {{ nota }}
    </p>
    <ConstanciaDeDevolucionDeVenta :devolucion="devolucion" :venta="venta" :empresa="sesion.empresa?.nombre ?? ''" />
    <div class="flex flex-wrap justify-center gap-2 print:hidden">
      <BotonBase :icono="Printer" @click="imprimir">Imprimir</BotonBase>
      <BotonBase
        v-if="devolucion.estado === 'vigente' && !devolucion.notaDelCertificador"
        v-permiso="'cuentas-por-cobrar.ventas.anular-devolucion'"
        variante="peligro"
        :icono="Ban"
        @click="abierta = true"
      >
        Anular la devolución
      </BotonBase>
    </div>
    <VentanaDeAnularDevolucion
      :abierta="abierta"
      :devolucion="devolucion"
      :venta="venta"
      :enviando="ficha.enviando.value"
      :errores="ficha.errores.value"
      @anular="ficha.anular"
      @cerrar="abierta = false"
    />
    <VentanaDeSegundaPersona :autorizacion="ficha.autorizacion" />
  </div>
  <FichaNoEncontrada v-else :titulo="textos.venta.devolucion" :volver="volver" />
</template>
