<script setup lang="ts">
import { CircleSlash, Eye, FileCode, FilePlus2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  estadoDeLaNotaDeVenta,
  hayAlgoDeNotas,
  NOMBRE_DE_LA_NOTA,
} from '../../composables/notas-de-venta/nota-de-venta';
import { usarNotasDeVenta } from '../../composables/notas-de-venta/usar-notas-de-venta';
import { resumenDelDescarteDeNota } from '../../composables/factura-electronica/descartes';
import VentanaDeDescarte from '../factura-electronica/VentanaDeDescarte.vue';
import VentanaDeSegundaPersona from '../VentanaDeSegundaPersona.vue';
import VentanaDeNota from './VentanaDeNota.vue';

/** Las notas de débito y rebajas de una venta certificada, en su ficha. */
const props = defineProps<{ ventaId: string; cajaId: string; alCambiar: () => Promise<void> }>();
const { datos, cargar, peticion, notaEnCurso, bajar, descarte, elegida, descartarNota } = usarNotasDeVenta(
  { id: props.ventaId, cajaId: props.cajaId },
  () => props.alCambiar(),
);
</script>

<template>
  <TarjetaBase v-if="datos && hayAlgoDeNotas(datos)" class="space-y-3 print:hidden">
    <h2 class="font-semibold">Notas de débito y rebajas</h2>
    <p v-if="datos.razonParaNo" class="text-sm">{{ datos.razonParaNo }}</p>
    <ul class="space-y-3">
      <li v-for="nota in datos.notas" :key="nota.id" class="space-y-1 text-sm">
        <p class="font-medium break-words">
          {{ NOMBRE_DE_LA_NOTA[nota.tipoDte] }} {{ nota.documento }} · {{ formatearMonto(nota.monto) }}
          <span v-if="nota.interes">· interés por mora</span>
        </p>
        <p class="break-words">{{ nota.motivo }}</p>
        <p role="status" class="break-words">{{ estadoDeLaNotaDeVenta(nota) }}</p>
        <div class="flex flex-wrap gap-2">
          <BotonBase
            v-if="nota.tienePdf"
            variante="secundario"
            pequeno
            :icono="Eye"
            :cargando="notaEnCurso === `${nota.id}:pdf`"
            :aria-label="`Ver la nota ${nota.documento}`"
            @click="bajar(nota.id, 'pdf')"
          >
            Ver
          </BotonBase>
          <BotonBase
            v-if="nota.tieneXml"
            variante="secundario"
            pequeno
            :icono="FileCode"
            :cargando="notaEnCurso === `${nota.id}:xml`"
            :aria-label="`Bajar el XML de la nota ${nota.documento}`"
            @click="bajar(nota.id, 'xml')"
          >
            XML
          </BotonBase>
          <BotonBase
            v-if="nota.descartable"
            v-permiso="'cuentas-por-cobrar.notas-de-venta.crear'"
            variante="secundario"
            pequeno
            :icono="CircleSlash"
            @click="descartarNota(nota)"
          >
            No la voy a repetir
          </BotonBase>
        </div>
      </li>
    </ul>
    <div class="flex flex-wrap gap-2">
      <BotonBase
        v-if="datos.puedeCrear"
        v-permiso="'cuentas-por-cobrar.notas-de-venta.crear'"
        variante="secundario"
        :icono="FilePlus2"
        @click="peticion.abierta.value = true"
      >
        Nota de débito o rebaja
      </BotonBase>
      <BotonBase v-if="datos.notas.some((n) => n.estado === 'en_tramite')" variante="secundario" @click="cargar">
        Actualizar
      </BotonBase>
    </div>
    <VentanaDeNota
      v-if="datos.puedeCrear"
      :abierta="peticion.abierta.value"
      :datos="datos"
      :enviando="peticion.enviando.value"
      :errores="peticion.errores.value"
      @pedir="peticion.pedir"
      @cerrar="peticion.abierta.value = false"
    />
    <VentanaDeSegundaPersona :autorizacion="peticion.autorizacion" />
    <VentanaDeDescarte
      v-if="elegida"
      v-model="descarte.edicion.value"
      :abierta="descarte.abierta.value"
      :resumen="resumenDelDescarteDeNota(elegida)"
      :enviando="descarte.enviando.value"
      :errores="descarte.faltas.value"
      @cerrar="descarte.abierta.value = false"
      @guardar="descarte.guardar"
    />
  </TarjetaBase>
</template>
