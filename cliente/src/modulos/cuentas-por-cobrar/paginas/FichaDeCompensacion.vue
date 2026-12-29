<script setup lang="ts">
import { Ban, Printer } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import BotonesDeDocumento from '@/modulos/core/componentes/archivos/BotonesDeDocumento.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EnlaceAPartida from '@/modulos/core/componentes/EnlaceAPartida.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import LiquidacionImpresa from '../componentes/compensaciones/LiquidacionImpresa.vue';
import RenglonesDeCompensacion from '../componentes/compensaciones/RenglonesDeCompensacion.vue';
import VentanaDeAnularCompensacion from '../componentes/compensaciones/VentanaDeAnularCompensacion.vue';
import {
  AVISO_GUARDADO_DEL_UMBRAL,
  detallesDeLaFicha,
  resumenDeAnular,
  tituloDeCompensacion,
} from '../composables/compensaciones/fichas-de-compensacion';
import { usarFichaDeCompensacion } from '../composables/compensaciones/usar-ficha-de-compensacion';
import { VENTANAS_DE_COMPENSACIONES as TEXTOS } from '../textos-de-compensaciones';

/** Una compensación: con quién, qué documentos rebajó, el acuerdo y sus acciones. */
const props = defineProps<{ id: string }>();
const pantalla = usarFichaDeCompensacion(() => props.id);
const { datos: compensacion, cargando, permisos, anular, archivo, imprimir, puedeCompensar } = pantalla;
const volver = { texto: TEXTOS.titulo, ruta: { name: 'cuentas-por-cobrar.compensaciones' } };
</script>

<template>
  <div v-if="compensacion" class="space-y-6 print:space-y-0">
    <EncabezadoPagina
      class="print:hidden"
      :titulo="tituloDeCompensacion(compensacion)"
      :descripcion="compensacion.nombre"
      :volver="volver"
    >
      <InsigniaBase v-if="compensacion.estado === 'anulado'" class="self-center" tono="rojo">Anulada</InsigniaBase>
      <BotonBase variante="secundario" :icono="Printer" @click="imprimir">{{ TEXTOS.imprimir }}</BotonBase>
      <BotonBase
        v-if="permisos.anular.value && compensacion.estado === 'vigente'"
        variante="secundario"
        :icono="Ban"
        @click="anular.abrir()"
      >
        {{ TEXTOS.anular }}
      </BotonBase>
    </EncabezadoPagina>
    <div class="space-y-6 print:hidden">
      <p v-if="compensacion.avisoDelUmbral" class="rounded-lg bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/20">
        {{ AVISO_GUARDADO_DEL_UMBRAL }}
      </p>
      <DatosDelRegistro :detalles="detallesDeLaFicha(compensacion)" />
      <div class="grid gap-4 lg:grid-cols-2">
        <RenglonesDeCompensacion titulo="Le debía a usted" :renglones="compensacion.porCobrar" />
        <RenglonesDeCompensacion titulo="Usted le debía" :renglones="compensacion.porPagar" />
      </div>
      <EnlaceAPartida origen="cuentas-por-cobrar.compensaciones" :documento-id="compensacion.id" />
      <BotonesDeDocumento
        nombre="el acuerdo firmado"
        :tiene="compensacion.tieneArchivo"
        :direccion="archivo.direccion(compensacion.id)"
        permiso="cuentas-por-cobrar.compensaciones.crear"
        :puede-subir="puedeCompensar && compensacion.estado === 'vigente' && !compensacion.tieneArchivo"
        :enviando="archivo.enCurso.value === compensacion.id"
        @subir="archivo.subir(compensacion.id, $event)"
      />
    </div>
    <LiquidacionImpresa :compensacion="compensacion" />
    <VentanaDeAnularCompensacion
      v-model="anular.edicion.value"
      :abierta="anular.abierta.value"
      :resumen="resumenDeAnular(compensacion)"
      :errores="anular.errores.value"
      :enviando="anular.enviando.value"
      @cerrar="anular.cerrar"
      @guardar="anular.guardar"
    />
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <p v-else class="text-sm text-red-700 dark:text-red-400" role="alert">
    No se pudo cargar la compensación. Vuelva a la lista e intente de nuevo.
  </p>
</template>
