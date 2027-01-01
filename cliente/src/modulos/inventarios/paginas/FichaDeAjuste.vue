<script setup lang="ts">
import { Printer } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import OrigenEnVentaAnulada from '../componentes/ajustes/OrigenEnVentaAnulada.vue';
import DiferenciasDelAjuste from '../componentes/ajustes/DiferenciasDelAjuste.vue';
import AyudaDeCausaEquivocada from '../componentes/ajustes/AyudaDeCausaEquivocada.vue';
import MermaDelAjuste from '../componentes/ajustes/MermaDelAjuste.vue';
import SeccionDeFactura from '../componentes/ajustes/SeccionDeFactura.vue';
import VentanasDelSoporte from '../componentes/ajustes/VentanasDelSoporte.vue';
import AvisoDeTrabajando from '../componentes/compartido/AvisoDeTrabajando.vue';
import VentanaDeAprobacionPropia from '../componentes/ajustes/VentanaDeAprobacionPropia.vue';
import VentanaDeMotivo from '../componentes/compartido/VentanaDeMotivo.vue';
import {
  avisoDeSoporteSinArchivo,
  avisosDeLaFicha,
  detallesDeLaFichaDeAjuste,
  resumenDeAnulacionDeAjuste,
  tituloDeAjuste,
} from '../composables/ajustes/detalles-de-ajuste';
import {
  ETIQUETAS_DE_ESTADO_DE_AJUSTE,
  RESUMEN_DE_RECHAZO,
  TONO_DE_ESTADO_DE_AJUSTE,
} from '../composables/ajustes/textos-de-ajuste';
import { usarFichaDeAjuste } from '../composables/ajustes/usar-ficha-de-ajuste';
import { VENTANAS_INVENTARIOS } from '../textos';

const props = defineProps<{ ajusteId: string }>();
const ficha = usarFichaDeAjuste(props.ajusteId);
const { ajuste, cargando, aprobando, aprobar, rechazo, anulacion, soportes, ventanas, accionDeLinea } = ficha;
const { aprobacionPropia, merma } = ficha;
const imprimir = () => window.print();
const volver = {
  texto: `Volver a ${VENTANAS_INVENTARIOS.ajustes.titulo}`,
  ruta: { name: 'inventarios.ajustes' },
};
</script>

<template>
  <div v-if="ajuste" class="space-y-4">
    <EncabezadoPagina :titulo="tituloDeAjuste(ajuste)" descripcion="Ajuste de inventario" :volver="volver">
      <InsigniaBase :tono="TONO_DE_ESTADO_DE_AJUSTE[ajuste.estado]">
        {{ ETIQUETAS_DE_ESTADO_DE_AJUSTE[ajuste.estado] }}
      </InsigniaBase>
      <BotonBase variante="secundario" :icono="Printer" class="print:hidden" @click="imprimir"> Imprimir </BotonBase>
      <template v-if="ajuste.estado === 'por_aprobar'">
        <span v-permiso="'inventarios.ajustes.aprobar'" class="contents">
          <BotonBase variante="secundario" class="print:hidden" @click="rechazo.abrir">Rechazar</BotonBase>
          <BotonBase class="print:hidden" :cargando="aprobando" @click="aprobar">Aprobar</BotonBase>
        </span>
      </template>
      <span v-if="ajuste.estado === 'aprobado'" v-permiso="'inventarios.ajustes.anular'" class="contents">
        <BotonBase variante="secundario" class="print:hidden" @click="anulacion.abrir">Anular</BotonBase>
      </span>
    </EncabezadoPagina>
    <AvisoDeTrabajando :activo="aprobando" />

    <ul
      v-if="avisosDeLaFicha(ajuste).length"
      role="status"
      class="space-y-1 rounded-lg bg-trigo-300/30 px-3 py-2 text-sm dark:bg-trigo-500/20"
    >
      <li v-for="aviso in avisosDeLaFicha(ajuste)" :key="aviso">{{ aviso }}</li>
    </ul>
    <p
      v-if="avisoDeSoporteSinArchivo(ajuste)"
      role="status"
      class="rounded-lg bg-trigo-300/30 px-3 py-2 text-sm dark:bg-trigo-500/20"
    >
      {{ avisoDeSoporteSinArchivo(ajuste) }}
    </p>
    <OrigenEnVentaAnulada v-if="ajuste.origen === 'venta_anulada'" :anulado="ajuste.estado === 'anulado'" />
    <DatosDelRegistro :detalles="detallesDeLaFichaDeAjuste(ajuste)" />
    <RouterLink
      v-if="ajuste.documentoId"
      :to="{ name: 'inventarios.movimientos.ficha', params: { documentoId: ajuste.documentoId } }"
      class="inline-block text-sm font-medium text-campo-700 underline dark:text-campo-300 print:hidden"
    >
      Ver el documento del kardex que generó este ajuste
    </RouterLink>
    <SeccionDeFactura :ajuste="ajuste" @anotar="ventanas.factura.abrir" @sin-factura="ventanas.sinFactura.abrir" />
    <MermaDelAjuste :ajuste="ajuste" :recalculando="merma.recalculando.value" @recalcular="merma.recalcular" />
    <DiferenciasDelAjuste
      :ajuste="ajuste"
      :linea-ocupada="soportes.lineaOcupada.value"
      @subir="soportes.subir"
      @abrir="soportes.abrir"
      @accion="accionDeLinea"
    />
    <AyudaDeCausaEquivocada :ajuste="ajuste" />
    <VentanasDelSoporte :ajuste="ajuste" :ventanas="ventanas" />

    <VentanaDeAprobacionPropia :titulo="tituloDeAjuste(ajuste)" :aprobacion="aprobacionPropia" />
    <VentanaDeMotivo
      v-model="rechazo.edicion.value"
      :titulo="`Rechazar ${tituloDeAjuste(ajuste)}`"
      :resumen="RESUMEN_DE_RECHAZO"
      texto-del-boton="Rechazar"
      :enviando="rechazo.enviando.value"
      :errores="rechazo.errores.value"
      @cerrar="rechazo.edicion.value.abierta = false"
      @guardar="rechazo.guardar"
    />
    <VentanaDeMotivo
      v-model="anulacion.edicion.value"
      :titulo="`Anular ${tituloDeAjuste(ajuste)}`"
      :resumen="resumenDeAnulacionDeAjuste(ajuste)"
      texto-del-boton="Anular"
      :enviando="anulacion.enviando.value"
      :errores="anulacion.errores.value"
      @cerrar="anulacion.edicion.value.abierta = false"
      @guardar="anulacion.guardar"
    />
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
  <FichaNoEncontrada v-else titulo="Ajuste" :volver="volver" />
</template>
