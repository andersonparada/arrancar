<script setup lang="ts">
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import AccionesDeLaFicha from '../componentes/orden/AccionesDeLaFicha.vue';
import CambiosDeClase from '../componentes/orden/CambiosDeClase.vue';
import HistoriaDeLaOrden from '../componentes/orden/HistoriaDeLaOrden.vue';
import SeccionDeAutorizaciones from '../componentes/orden/SeccionDeAutorizaciones.vue';
import SeccionDeInformes from '../componentes/orden/SeccionDeInformes.vue';
import SeccionDeLaFicha from '../componentes/orden/SeccionDeLaFicha.vue';
import SeccionDePagosDeLaOrden from '../componentes/orden/SeccionDePagosDeLaOrden.vue';
import SeccionDeResoluciones from '../componentes/orden/SeccionDeResoluciones.vue';
import VentanasDeLaFicha from '../componentes/orden/VentanasDeLaFicha.vue';
import SolicitudesPendientes from '../componentes/embargos/SolicitudesPendientes.vue';
import { detallesDeLaOrden } from '../composables/embargos/detalles-de-autorizacion';
import { usarRutaAnterior } from '../composables/retenciones/usar-volver';
import { volverDeLaOrden } from '../composables/retenciones/volver';
import { usarAtajosDeLaFicha } from '../composables/orden/usar-atajos-de-la-ficha';
import { usarFichaDeOrden } from '../composables/orden/usar-ficha-de-orden';

const props = defineProps<{ descuentoId: string }>();
const ficha = usarFichaDeOrden(props.descuentoId);
const { datos, cargando, orden, acciones, historia, persona, correccion, decision } = ficha;
const atajos = usarAtajosDeLaFicha(ficha);
const volver = volverDeLaOrden(usarRutaAnterior());
</script>

<template>
  <p v-if="cargando && !datos" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <FichaNoEncontrada v-else-if="!datos || !orden || !acciones" titulo="Orden" :volver="volver" />
  <div v-else class="space-y-6">
    <EncabezadoPagina :titulo="`Orden ${orden.orden?.referencia ?? ''}`" :descripcion="persona" :volver="volver" />
    <AccionesDeLaFicha
      :acciones="acciones"
      @corregir="correccion.abrir(orden, $event)"
      @resolucion="atajos.registrarResolucion(null)"
      @levantamiento="atajos.registrarResolucion('levantamiento')"
      @informe="atajos.anotarInforme"
      @confirmar-anulacion="ficha.confirmarAnulacion(orden)"
    />
    <CambiosDeClase v-if="ficha.ve.verMontos" :descuento-id="orden.id" :clase="orden.clase" />
    <SolicitudesPendientes
      :pendientes="orden.solicitudesPendientes"
      :clase="orden.clase"
      :fecha-de-inicio="orden.fechaDeInicio"
    />
    <DatosDelRegistro :detalles="detallesDeLaOrden(orden, persona)" />
    <SeccionDeLaFicha v-if="datos.resumen" titulo="Resoluciones del juzgado">
      <SeccionDeResoluciones :resoluciones="datos.resumen.resoluciones" @administrar="atajos.administrarResoluciones" />
    </SeccionDeLaFicha>
    <SeccionDeLaFicha titulo="Informes al juzgado">
      <SeccionDeInformes :informes="datos.informes" @acuse="atajos.anotarAcuse" @anular="atajos.anularInforme" />
    </SeccionDeLaFicha>
    <SeccionDeLaFicha v-if="datos.pagos" titulo="Pagos">
      <SeccionDePagosDeLaOrden :pagos="datos.pagos" />
    </SeccionDeLaFicha>
    <SeccionDeLaFicha v-if="ficha.ve.verMontos" titulo="Autorizaciones">
      <SeccionDeAutorizaciones :autorizaciones="datos.autorizaciones" @ver="decision.ver" />
    </SeccionDeLaFicha>
    <SeccionDeLaFicha titulo="Historia">
      <HistoriaDeLaOrden :sucesos="historia" />
    </SeccionDeLaFicha>
    <VentanasDeLaFicha :ficha="ficha" />
  </div>
</template>
