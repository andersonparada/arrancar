<script setup lang="ts">
import { computed } from 'vue';
import type { CajaDelTurno } from '../composables/usar-caja';
import VentanaDeArqueo from './VentanaDeArqueo.vue';
import VentanaDeAutorizacionDeCaja from './VentanaDeAutorizacionDeCaja.vue';
import VentanaDeMotivo from './VentanaDeMotivo.vue';
import VentanaDeMovimiento from './VentanaDeMovimiento.vue';
import VentanaDelDepositoEnBancos from './VentanaDelDepositoEnBancos.vue';
import VentanaDelDestinoDelTraslado from './VentanaDelDestinoDelTraslado.vue';

/** Todas las ventanas de la pantalla Caja; cada una se abre desde su acción. */
const props = defineProps<{ caja: CajaDelTurno }>();

// `caja` es un objeto reactivo que no cambia: se separan sus partes para enlazarlas con `v-model`.
const { datos, autorizacion, movimiento, arqueo, motivo, transito, depositoEnBancos } = props.caja;
const esperado = computed(() => (datos.resumen && !datos.resumen.oculto ? datos.resumen.efectivoEsperado : null));
const otrosMedios = computed(() =>
  datos.catalogos.medios.filter((medio) => !medio.esEfectivo && medio.claveDeSistema !== 'cheque'),
);
</script>

<template>
  <VentanaDeMovimiento
    v-model="movimiento.edicion"
    :abierta="movimiento.abierta"
    :enviando="movimiento.enviando"
    :subiendo="movimiento.subiendo"
    :nombre-del-comprobante="movimiento.nombreDelComprobante"
    :errores="movimiento.errores"
    :medios="datos.catalogos.medios"
    :conceptos="datos.catalogos.conceptos"
    @cerrar="movimiento.cerrar()"
    @guardar="movimiento.guardar()"
    @subir="movimiento.subirComprobante($event)"
  />
  <VentanaDeArqueo
    v-model="arqueo.edicion"
    :abierta="arqueo.abierta"
    :enviando="arqueo.enviando"
    :de-cierre="arqueo.clase === 'de_cierre'"
    :errores="arqueo.errores"
    :efectivo-esperado="esperado"
    :otros-medios="otrosMedios"
    @cerrar="arqueo.cerrar()"
    @guardar="arqueo.guardar()"
  />
  <VentanaDeMotivo
    v-model="motivo.edicion"
    :abierta="motivo.abierta"
    :titulo="motivo.accion?.titulo ?? ''"
    :resumen="motivo.accion?.resumen ?? ''"
    :texto-del-boton="motivo.accion?.textoDelBoton ?? ''"
    :enviando="motivo.enviando"
    :errores="motivo.errores"
    @cerrar="motivo.cerrar()"
    @guardar="motivo.guardar()"
  />
  <VentanaDelDestinoDelTraslado
    v-model="transito.edicion"
    :abierta="transito.abierta"
    :enviando="transito.enviando"
    :movimiento="transito.pendiente"
    :turnos="transito.destinos"
    :errores="transito.errores"
    @cerrar="transito.cerrar()"
    @guardar="transito.guardar()"
  />
  <VentanaDelDepositoEnBancos
    v-model="depositoEnBancos.edicion"
    :abierta="depositoEnBancos.abierta"
    :enviando="depositoEnBancos.enviando"
    :cargando="depositoEnBancos.cargando"
    :movimiento="depositoEnBancos.pendiente"
    :cuentas="depositoEnBancos.opcionesDeCuentas"
    :notas="depositoEnBancos.opcionesDeNotas"
    :aviso-de-cuentas="depositoEnBancos.aviso"
    :errores="depositoEnBancos.errores"
    @cerrar="depositoEnBancos.cerrar()"
    @guardar="depositoEnBancos.guardar()"
  />
  <VentanaDeAutorizacionDeCaja
    v-model="autorizacion.edicion"
    :abierta="autorizacion.abierta"
    :resumen="autorizacion.operacion?.resumen ?? 'esta operación'"
    :accion="autorizacion.operacion?.accion"
    :caja-id="autorizacion.operacion?.cajaId"
    :mensaje="autorizacion.mensaje"
    :enviando="autorizacion.enviando"
    @cerrar="autorizacion.cancelar()"
    @autorizar="autorizacion.autorizar()"
  />
</template>
