<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  avisoDeTraslado,
  nombreDelDestino,
  trasladoElegido,
  trasladosDe,
} from '../../composables/retenciones/traslado-de-lo-retenido';
import type { usarLiberacion } from '../../composables/retenciones/usar-liberacion';

/** Pedir que se entregue lo frenado porque el juzgado lo mandó; lo autoriza otra persona. */
const props = defineProps<{ pantalla: ReturnType<typeof usarLiberacion> }>();
const { edicion, errores, enviando, opciones, resoluciones, traslados, maximo, porQueNo } = props.pantalla;
const posibles = computed(() => trasladosDe(traslados.value, edicion.value?.resolucionId ?? null));
const destino = computed(() => trasladoElegido(posibles.value, edicion.value?.ordenDestinoId ?? null));
const destinos = computed(() => posibles.value.map((p) => ({ valor: p.ordenDestinoId, texto: nombreDelDestino(p) })));
</script>

<template>
  <VentanaModal
    :abierta="edicion !== null"
    :titulo="destino ? 'Pasar lo retenido a la otra orden' : 'Pedir liberación'"
    @cerrar="pantalla.cerrar"
  >
    <form v-if="edicion" id="form-liberacion" class="space-y-3" @submit.prevent="pantalla.guardar">
      <p class="text-sm wrap-break-word">
        {{ edicion.linea.trabajador.nombre }}: en disputa {{ formatearMonto(edicion.linea.frenado) }}, por pagar
        {{ formatearMonto(edicion.linea.porPagar) }}.
      </p>
      <p v-if="resoluciones && !opciones.length" class="text-sm" role="status">
        Ninguna resolución registrada permite liberar este dinero. Hace falta una que mande entregarlo, posterior a toda
        orden de no pagar: regístrela en la ficha de la orden.
      </p>
      <CampoSelector
        v-model="edicion.resolucionId"
        etiqueta="Resolución que lo manda"
        requerido
        :opciones="opciones"
        texto-vacio="Elija la resolución"
        :error="errores.resolucionId"
      />
      <CampoSelector
        v-if="destinos.length > 1"
        v-model="edicion.ordenDestinoId"
        etiqueta="Orden que recibe el dinero"
        requerido
        :opciones="destinos"
      />
      <p v-if="destino" class="text-sm wrap-break-word" role="status">{{ avisoDeTraslado(destino) }}</p>
      <p v-if="maximo !== null" class="text-sm" role="status">
        Con esta resolución se puede {{ destino ? 'pasar' : 'liberar' }} hasta {{ formatearMonto(maximo) }}.
      </p>
      <p v-if="porQueNo" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ porQueNo }}</p>
      <CampoTexto v-model="edicion.monto" etiqueta="Cuánto" tipo="number" requerido :error="errores.monto" />
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        multilinea
        requerido
        :longitud-maxima="300"
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="pantalla.cerrar">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-liberacion" :cargando="enviando">Solicitar</BotonBase>
    </template>
  </VentanaModal>
</template>
