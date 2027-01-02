<script setup lang="ts">
import { Ban, Trash2 } from 'lucide-vue-next';
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EnlaceAPartida from '@/modulos/core/componentes/EnlaceAPartida.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import AvisoDePeriodoBloqueado from '../componentes/documentos/AvisoDePeriodoBloqueado.vue';
import AvisosDelRegistro from '../componentes/documentos/AvisosDelRegistro.vue';
import FacturaDeRecibo from '../componentes/documentos/FacturaDeRecibo.vue';
import EnlaceParaRecibir from '../componentes/documentos/EnlaceParaRecibir.vue';
import DocumentoQueModificaLaNota from '../componentes/documentos/DocumentoQueModificaLaNota.vue';
import MotivosDelDocumento from '../componentes/documentos/MotivosDelDocumento.vue';
import CuerpoDeLaFicha from '../componentes/documentos/CuerpoDeLaFicha.vue';
import SeccionDeFicha from '../componentes/documentos/SeccionDeFicha.vue';
import VentanaDeAnulacion from '../componentes/documentos/VentanaDeAnulacion.vue';
import PreguntaDelDinero from '../componentes/pagos/PreguntaDelDinero.vue';
import SeccionDePagoDeLaFicha from '../componentes/pagos/SeccionDePagoDeLaFicha.vue';
import { usarPagosDeLaFicha } from '../composables/pagos/usar-pagos-de-la-ficha';
import { usarModulosDelPago } from '../composables/pagos/usar-opciones-de-pago';
import {
  detallesDeAnulacion,
  textoDeEstado,
  tituloDeDocumento,
  tonoDeEstado,
} from '../composables/documentos/detalles-de-documento';
import { avisosQueFaltanPorDecir, tomarAvisosDelRegistro } from '../composables/documentos/avisos-del-registro';
import { explicacionesDeAcciones, resumenDeAnulacion } from '../composables/documentos/reglas-de-baja-de-documento';
import { usarBajaDeDocumento } from '../composables/documentos/usar-baja-de-documento';
import { usarFichaDeDocumento } from '../composables/documentos/usar-ficha-de-documento';
import { VENTANA_DE_DOCUMENTOS } from '../textos-de-documentos';

/** La ficha de una factura o de una nota (de crédito o de débito), con anular y eliminar. */
const props = defineProps<{ documentoId: string }>();

const router = useRouter();
// Si se llegó desde el registro, trae los avisos del servidor (se entregan una sola vez).
const avisosDelRegistro = ref(tomarAvisosDelRegistro(props.documentoId));
const { ficha, cargando, conceptos, reemplazar, refrescar } = usarFichaDeDocumento(() => props.documentoId);
const pago = usarPagosDeLaFicha(() => ficha.value, refrescar);
const baja = usarBajaDeDocumento(
  ficha,
  { anular: reemplazar, eliminar: () => router.replace({ name: 'libro-de-compras.documentos' }) },
  { tienePagos: () => !!pago.pagos.value?.pagos.length, conBancos: usarModulosDelPago().conBancos },
);
const volver = { texto: VENTANA_DE_DOCUMENTOS.titulo, ruta: { name: 'libro-de-compras.documentos' } };
</script>

<template>
  <div v-if="ficha" class="space-y-6">
    <EncabezadoPagina :titulo="tituloDeDocumento(ficha)" :descripcion="ficha.nombreEmisor" :volver="volver">
      <InsigniaBase class="self-center" :tono="tonoDeEstado(ficha.estado)">{{
        textoDeEstado(ficha.estado)
      }}</InsigniaBase>
      <BotonBase
        v-if="ficha.puedeAnular"
        v-permiso="'libro-de-compras.documentos.anular'"
        variante="secundario"
        :icono="Ban"
        @click="baja.abrirAnulacion"
      >
        Anular el registro (no anula la factura en la SAT)
      </BotonBase>
      <BotonBase
        v-if="ficha.puedeEliminar"
        v-permiso="'libro-de-compras.documentos.eliminar'"
        variante="secundario"
        :icono="Trash2"
        @click="baja.eliminar"
      >
        Eliminar
      </BotonBase>
    </EncabezadoPagina>

    <AvisosDelRegistro
      :avisos="avisosQueFaltanPorDecir(avisosDelRegistro, pago.pagos.value)"
      @cerrar="avisosDelRegistro = { avisos: [], avisosSinElDelConteo: [] }"
    />
    <EnlaceAPartida :key="ficha.estado" origen="libro-de-compras.documentos" :documento-id="documentoId" />
    <AvisoDePeriodoBloqueado v-if="baja.errores.value.periodo" :mensaje="baja.errores.value.periodo" />
    <p
      v-for="explicacion in explicacionesDeAcciones(ficha)"
      :key="explicacion"
      class="text-sm text-tierra-600 dark:text-tierra-300"
    >
      {{ explicacion }}
    </p>
    <SeccionDeFicha v-if="ficha.estado === 'anulado'" titulo="Registro anulado">
      <DatosDelRegistro :detalles="detallesDeAnulacion(ficha)" />
    </SeccionDeFicha>
    <SeccionDePagoDeLaFicha :pago="pago" :anulado="ficha.estado === 'anulado'" />
    <EnlaceParaRecibir :ficha="ficha" />
    <FacturaDeRecibo :key="ficha.id" :ficha="ficha" @anotada="reemplazar" />
    <MotivosDelDocumento :ficha="ficha" />
    <DocumentoQueModificaLaNota :ficha="ficha" />

    <CuerpoDeLaFicha :ficha="ficha" :conceptos="conceptos" />

    <VentanaDeAnulacion
      v-model="baja.edicion.value"
      :resumen="resumenDeAnulacion(ficha)"
      :tipo="ficha.tipo"
      :puede-eliminar="ficha.puedeEliminar"
      :errores="baja.errores.value"
      :enviando="baja.enviando.value"
      @cerrar="baja.edicion.value.abierta = false"
      @guardar="baja.anular"
      @eliminar="baja.eliminar"
    >
      <PreguntaDelDinero
        v-if="baja.edicion.value.pideDinero"
        v-model="baja.edicion.value.dinero"
        :opciones="pago.opciones.value"
        :errores="baja.errores.value"
      />
    </VentanaDeAnulacion>
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
</template>
