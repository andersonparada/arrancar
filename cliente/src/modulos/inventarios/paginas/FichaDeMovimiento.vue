<script setup lang="ts">
import { Printer, Receipt } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import OfertaDeDocumentoCorrecto from '../componentes/compartido/OfertaDeDocumentoCorrecto.vue';
import VentanaDeMotivo from '../componentes/compartido/VentanaDeMotivo.vue';
import AccionDeDevolucionDeObra from '../componentes/documentos/AccionDeDevolucionDeObra.vue';
import VentanaDeFel from '../componentes/documentos/VentanaDeFel.vue';
import RenglonesDelDocumento from '../componentes/documentos/RenglonesDelDocumento.vue';
import { sePuedeDevolver } from '../composables/documentos/edicion-de-devolucion-de-obra';
import {
  detallesDeLaFicha,
  permisoParaAnularDocumento,
  resumenDeAnulacion,
  tituloDeDocumento,
  vieneDeUnaVentaAnulada,
} from '../composables/documentos/detalles-de-documento';
import { usarFichaDeDocumento } from '../composables/documentos/usar-ficha-de-documento';
import { VENTANAS_INVENTARIOS } from '../textos';

const props = defineProps<{ documentoId: string }>();

const { documento, cargando, recargar, edicion, enviando, errores, abrir, guardar, fel } = usarFichaDeDocumento(
  props.documentoId,
);
const imprimir = () => window.print();
const volver = {
  texto: `Volver a ${VENTANAS_INVENTARIOS.movimientos.titulo}`,
  ruta: { name: 'inventarios.movimientos' },
};
</script>

<template>
  <div v-if="documento" class="space-y-4">
    <EncabezadoPagina :titulo="tituloDeDocumento(documento)" descripcion="Movimiento de inventario" :volver="volver">
      <InsigniaBase v-if="documento.estado === 'anulado'" tono="rojo">Anulado</InsigniaBase>
      <BotonBase variante="secundario" :icono="Printer" class="print:hidden" @click="imprimir"> Imprimir </BotonBase>
      <AccionDeDevolucionDeObra v-if="sePuedeDevolver(documento)" :documento="documento" @devuelta="recargar" />
      <span
        v-if="documento.estado === 'vigente' && documento.clase === 'salida_especial'"
        v-permiso="'inventarios.salidas-especiales.editar'"
        class="contents"
      >
        <BotonBase variante="secundario" :icono="Receipt" class="print:hidden" @click="fel.abrir">
          {{ documento.numeroFel ? 'Corregir factura FEL' : 'Anotar factura FEL' }}
        </BotonBase>
      </span>
      <span
        v-if="documento.estado === 'vigente' && permisoParaAnularDocumento(documento)"
        v-permiso="permisoParaAnularDocumento(documento)!"
        class="contents"
      >
        <BotonBase variante="secundario" class="print:hidden" @click="abrir">Anular</BotonBase>
      </span>
    </EncabezadoPagina>

    <ul
      v-if="documento.avisos.length"
      role="status"
      class="space-y-1 rounded-lg bg-trigo-300/30 px-3 py-2 text-sm dark:bg-trigo-500/20"
    >
      <li v-for="aviso in documento.avisos" :key="aviso">{{ aviso }}</li>
    </ul>
    <OfertaDeDocumentoCorrecto v-if="documento.estado === 'anulado' && vieneDeUnaVentaAnulada(documento)" />
    <DatosDelRegistro :detalles="detallesDeLaFicha(documento)" />
    <RouterLink
      v-if="documento.ajusteId"
      v-permiso="'inventarios.ajustes.ver'"
      :to="{ name: 'inventarios.ajustes.ficha', params: { ajusteId: documento.ajusteId } }"
      class="inline-block text-sm font-medium text-campo-700 underline dark:text-campo-300 print:hidden"
    >
      Ver el ajuste de este documento (desde allí se anula)
    </RouterLink>
    <RenglonesDelDocumento :renglones="documento.renglones" />
    <VentanaDeFel
      v-model="fel.edicion.value"
      :enviando="fel.enviando.value"
      :errores="fel.errores.value"
      @cerrar="fel.edicion.value.abierta = false"
      @guardar="fel.guardar"
    />

    <VentanaDeMotivo
      v-model="edicion"
      :titulo="`Anular ${tituloDeDocumento(documento)}`"
      :resumen="resumenDeAnulacion(documento)"
      texto-del-boton="Anular"
      :enviando="enviando"
      :errores="errores"
      @cerrar="edicion.abierta = false"
      @guardar="guardar"
    />
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
  <FichaNoEncontrada v-else titulo="Movimiento" :volver="volver" />
</template>
