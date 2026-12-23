<script setup lang="ts">
import { Printer } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import LineaDelAjuste from '../componentes/ajustes/LineaDelAjuste.vue';
import VentanaDeMotivo from '../componentes/compartido/VentanaDeMotivo.vue';
import {
  admiteSoportes,
  detallesDeLaFichaDeAjuste,
  lineasSinArchivo,
  avisosDeLaFicha,
  sePuedeAnularElAjuste,
  tituloDeAjuste,
} from '../composables/ajustes/detalles-de-ajuste';
import {
  ETIQUETAS_DE_ESTADO_DE_AJUSTE,
  RESUMEN_DE_ANULACION,
  RESUMEN_DE_RECHAZO,
  TONO_DE_ESTADO_DE_AJUSTE,
} from '../composables/ajustes/textos-de-ajuste';
import { usarFichaDeAjuste } from '../composables/ajustes/usar-ficha-de-ajuste';
import { VENTANAS_INVENTARIOS } from '../textos';

const props = defineProps<{ ajusteId: string }>();
const { ajuste, cargando, aprobando, aprobar, rechazo, anulacion, soportes } = usarFichaDeAjuste(props.ajusteId);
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
      <span v-if="sePuedeAnularElAjuste(ajuste)" v-permiso="'inventarios.ajustes.anular'" class="contents">
        <BotonBase variante="secundario" class="print:hidden" @click="anulacion.abrir">Anular</BotonBase>
      </span>
    </EncabezadoPagina>

    <ul
      v-if="avisosDeLaFicha(ajuste).length"
      role="status"
      class="space-y-1 rounded-lg bg-trigo-300/30 px-3 py-2 text-sm dark:bg-trigo-500/20"
    >
      <li v-for="aviso in avisosDeLaFicha(ajuste)" :key="aviso">{{ aviso }}</li>
    </ul>
    <p
      v-if="admiteSoportes(ajuste) && lineasSinArchivo(ajuste).length"
      role="status"
      class="rounded-lg bg-trigo-300/30 px-3 py-2 text-sm dark:bg-trigo-500/20"
    >
      Hay {{ lineasSinArchivo(ajuste).length }} línea(s) con número de soporte pero sin su archivo. Adjúntelo antes de
      aprobar: sin el acta o la denuncia, el faltante lleva IVA.
    </p>
    <p v-if="ajuste.origen === 'venta_anulada'" class="text-sm text-tierra-600 dark:text-tierra-300 print:hidden">
      Lo creó la anulación de una venta, así que no se anula desde Inventarios.
    </p>
    <DatosDelRegistro :detalles="detallesDeLaFichaDeAjuste(ajuste)" />
    <RouterLink
      v-if="ajuste.documentoId"
      :to="{ name: 'inventarios.movimientos.ficha', params: { documentoId: ajuste.documentoId } }"
      class="inline-block text-sm font-medium text-campo-700 underline dark:text-campo-300 print:hidden"
    >
      Ver el documento del kardex que generó este ajuste
    </RouterLink>
    <TarjetaBase>
      <h2 class="font-semibold">Diferencias por artículo</h2>
      <ul class="mt-2 divide-y divide-tierra-100 dark:divide-tierra-800">
        <li v-for="linea in ajuste.lineas" :key="linea.id">
          <LineaDelAjuste
            :linea="linea"
            :admite-soporte="admiteSoportes(ajuste)"
            :ocupada="soportes.lineaOcupada.value === linea.id"
            @subir="(archivo) => soportes.subir(linea, archivo)"
            @abrir="soportes.abrir(linea)"
          />
        </li>
      </ul>
    </TarjetaBase>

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
      :resumen="RESUMEN_DE_ANULACION"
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
