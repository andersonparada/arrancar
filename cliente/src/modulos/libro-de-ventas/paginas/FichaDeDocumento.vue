<script setup lang="ts">
import { Ban, Trash2 } from 'lucide-vue-next';
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EnlaceAPartida from '@/modulos/core/componentes/EnlaceAPartida.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import EnlaceASaldosAFavor from '../componentes/documentos/EnlaceASaldosAFavor.vue';
import BotonReflejarAnulacion from '../componentes/documentos/BotonReflejarAnulacion.vue';
import AvisosDelRegistro from '../componentes/documentos/AvisosDelRegistro.vue';
import LineasDelDocumento from '../componentes/documentos/LineasDelDocumento.vue';
import NotasDelDocumento from '../componentes/documentos/NotasDelDocumento.vue';
import SeccionDeFicha from '../componentes/documentos/SeccionDeFicha.vue';
import TotalesDelDocumento from '../componentes/documentos/TotalesDelDocumento.vue';
import VentanaDeAnulacion from '../componentes/documentos/VentanaDeAnulacion.vue';
import VentasQueCubre from '../componentes/documentos/VentasQueCubre.vue';
import { usarCarteraEncendida } from '../composables/cartera-encendida';
import { tomarAvisosDelRegistro } from '../composables/documentos/avisos-del-registro';
import {
  detallesDeAnulacion,
  detallesDeEncabezado,
  textoDeEstado,
  tonoDeEstado,
} from '../composables/documentos/detalles-de-documento';
import { explicacionesDeAcciones, resumenDeAnulacion } from '../composables/documentos/reglas-de-baja-de-documento';
import { detallesDeLiquidaciones, recibioDeContado } from '../composables/documentos/reglas-de-liquidacion';
import { tituloDeDocumento } from '../composables/documentos/tipos-de-documento';
import { usarBajaDeDocumento } from '../composables/documentos/usar-baja-de-documento';
import { usarFichaDeDocumento } from '../composables/documentos/usar-ficha-de-documento';
import { usarVentasCubiertas } from '../composables/documentos/usar-ventas-cubiertas';
import { VENTANA_DE_DOCUMENTOS } from '../textos-de-documentos';

/** La ficha de un documento de venta, con anular y eliminar. */
const props = defineProps<{ documentoId: string }>();

const router = useRouter();
const sesion = usarSesion();
const conCartera = usarCarteraEncendida();
// Si se llegó desde el registro, trae los avisos del servidor (se entregan una sola vez).
const avisosDelRegistro = ref(tomarAvisosDelRegistro(props.documentoId));
const { ficha, cargando, reemplazar } = usarFichaDeDocumento(() => props.documentoId);
const cubiertas = usarVentasCubiertas(() => ficha.value);
const baja = usarBajaDeDocumento(ficha, reemplazar, () => router.replace({ name: 'libro-de-ventas.documentos' }));
const volver = { texto: VENTANA_DE_DOCUMENTOS.titulo, ruta: { name: 'libro-de-ventas.documentos' } };
</script>

<template>
  <div v-if="ficha" class="space-y-6">
    <EncabezadoPagina :titulo="tituloDeDocumento(ficha)" :descripcion="ficha.nombreReceptor" :volver="volver">
      <InsigniaBase class="self-center" :tono="tonoDeEstado(ficha.estado)">{{
        textoDeEstado(ficha.estado)
      }}</InsigniaBase>
      <BotonBase
        v-if="ficha.puedeAnular"
        v-permiso="'libro-de-ventas.documentos.anular'"
        variante="secundario"
        :icono="Ban"
        @click="baja.abrirAnulacion"
      >
        Anular el registro
      </BotonBase>
      <BotonReflejarAnulacion :ficha="ficha" @reflejada="reemplazar" />
      <BotonBase
        v-if="ficha.puedeEliminar"
        v-permiso="'libro-de-ventas.documentos.eliminar'"
        variante="secundario"
        :icono="Trash2"
        @click="baja.eliminar"
      >
        Eliminar
      </BotonBase>
    </EncabezadoPagina>
    <EnlaceAPartida :key="ficha.estado" origen="libro-de-ventas.documentos" :documento-id="documentoId" />

    <AvisosDelRegistro :avisos="avisosDelRegistro" @cerrar="avisosDelRegistro = []" />
    <EnlaceASaldosAFavor v-if="baja.quedoDineroAFavor.value" />
    <p
      v-for="explicacion in explicacionesDeAcciones(ficha, sesion.moduloActivo('cuentas-por-cobrar'))"
      :key="explicacion"
      class="text-sm text-tierra-600 dark:text-tierra-300"
    >
      {{ explicacion }}
    </p>
    <SeccionDeFicha v-if="ficha.estado === 'anulado'" titulo="Registro anulado">
      <DatosDelRegistro :detalles="detallesDeAnulacion(ficha)" />
    </SeccionDeFicha>

    <SeccionDeFicha titulo="Datos del documento">
      <DatosDelRegistro :detalles="detallesDeEncabezado(ficha, conCartera)" />
    </SeccionDeFicha>
    <SeccionDeFicha titulo="Totales"><TotalesDelDocumento :ficha="ficha" /></SeccionDeFicha>
    <SeccionDeFicha :titulo="`Líneas (${ficha.lineas.length})`"
      ><LineasDelDocumento :lineas="ficha.lineas"
    /></SeccionDeFicha>
    <SeccionDeFicha v-if="ficha.liquidaciones.length" titulo="Cómo se liquidó">
      <DatosDelRegistro :detalles="detallesDeLiquidaciones(ficha)" />
    </SeccionDeFicha>
    <SeccionDeFicha v-if="cubiertas.visible.value" titulo="Ventas que cubre">
      <VentasQueCubre :ventas="cubiertas.ventas.value" :faltan="cubiertas.faltan.value" />
    </SeccionDeFicha>
    <SeccionDeFicha v-if="ficha.notas.length" titulo="Notas que la corrigen">
      <NotasDelDocumento :notas="ficha.notas" />
    </SeccionDeFicha>

    <VentanaDeAnulacion
      v-model="baja.edicion.value"
      :resumen="resumenDeAnulacion(ficha)"
      :puede-eliminar="ficha.puedeEliminar"
      :con-dinero="recibioDeContado(ficha)"
      :errores="baja.errores.value"
      :enviando="baja.enviando.value"
      @cerrar="baja.edicion.value.abierta = false"
      @guardar="baja.anular"
      @eliminar="baja.eliminar"
    />
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
</template>
