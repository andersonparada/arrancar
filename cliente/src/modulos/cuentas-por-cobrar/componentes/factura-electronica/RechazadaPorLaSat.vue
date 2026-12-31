<script setup lang="ts">
import { computed } from 'vue';
import { FileCheck2, FileX2, Paperclip } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarRechazada } from '../../composables/factura-electronica/usar-rechazada';
import { usarConstanciaDelCierre } from '../../composables/factura-electronica/usar-archivos-de-factura';
import type { FacturaElectronica } from '../../servicios/factura-electronica.api';
import type { Venta } from '../../servicios/ventas.api';
import VentanaDeAutorizacion from '../VentanaDeAutorizacion.vue';
import VentanaDeCierreSinFactura from './VentanaDeCierreSinFactura.vue';
import VentanaDeSustitutaExterna from './VentanaDeSustitutaExterna.vue';

/** Lo que se hace con la rechazada además de emitir la sustituta: registrarla hecha por fuera o cerrar la venta. */
const props = defineProps<{ venta: Venta; factura: FacturaElectronica; actualizar: () => Promise<void> }>();
const sesion = usarSesion();
const { sustituta, cierre } = usarRechazada(
  () => props.venta,
  () => props.actualizar(),
);
const { bajando, bajar } = usarConstanciaDelCierre(props.venta.id);
const transcribe = computed(
  () =>
    sesion.puede('cuentas-por-cobrar.ventas.corregir-factura') && sesion.puede('cuentas-por-cobrar.dte.transcribir'),
);
</script>

<template>
  <div class="flex flex-wrap gap-2 print:hidden">
    <BotonBase
      v-if="factura.acciones.registrarSustituta && transcribe"
      variante="secundario"
      :icono="FileCheck2"
      @click="sustituta.abierta.value = true"
    >
      Registrar la sustituta hecha por fuera
    </BotonBase>
    <BotonBase
      v-if="factura.acciones.cerrarSinFactura"
      v-permiso="'cuentas-por-cobrar.ventas.cerrar-sin-factura'"
      variante="secundario"
      :icono="FileX2"
      @click="cierre.abrir()"
    >
      Cerrar sin factura válida
    </BotonBase>
    <BotonBase
      v-if="factura.estado === 'sin_factura_valida'"
      v-permiso="'cuentas-por-cobrar.ventas.cerrar-sin-factura'"
      variante="secundario"
      :icono="Paperclip"
      :cargando="bajando"
      @click="bajar"
    >
      Constancia del cierre
    </BotonBase>
    <VentanaDeSustitutaExterna
      :abierta="sustituta.abierta.value"
      :enviando="sustituta.enviando.value"
      :errores="{ ...sustituta.errores.value, ...sustituta.faltantes.value }"
      @registrar="sustituta.registrar"
      @cerrar="sustituta.abierta.value = false"
    />
    <VentanaDeCierreSinFactura
      :abierta="cierre.abierta.value"
      :errores="{ ...cierre.errores.value, ...cierre.faltantes.value }"
      @seguir="cierre.pedirAutorizacion"
      @cerrar="cierre.abierta.value = false"
    />
    <VentanaDeAutorizacion
      :accion="cierre.porAutorizar.value ? 'cerrar_sin_factura' : null"
      :monto="venta.total"
      :caja-id="venta.cajaId"
      :enviando="cierre.enviando.value"
      :errores="cierre.errores.value"
      @autorizar="cierre.cerrar"
      @cerrar="cierre.porAutorizar.value = null"
    />
  </div>
</template>
