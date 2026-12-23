<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import {
  cambiaUnaRespuesta,
  vuelveAPendiente,
  type EdicionDeFactura,
} from '../../composables/ajustes/factura-del-faltante';
import { AYUDA_DE_MOTIVO } from '../../composables/ajustes/textos-de-ajuste';
import type { LineaDeAjuste } from '../../servicios/ajustes.api';
import CamposDeFel from '../documentos/CamposDeFel.vue';
import LineasDeFaltanteElegibles from './LineasDeFaltanteElegibles.vue';

/** Anotar la factura que se emitió afuera por uno o varios faltantes. */
const props = defineProps<{
  lineas: LineaDeAjuste[];
  errores: Record<string, string>;
  enviando: boolean;
  conLibroDeVentas: boolean;
}>();
const edicion = defineModel<EdicionDeFactura>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const conMotivo = computed(() => cambiaUnaRespuesta(edicion.value, props.lineas));
const texto = computed(() =>
  vuelveAPendiente(edicion.value, props.lineas) ? 'Volver a «Pendiente»' : 'Guardar factura',
);
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Anotar factura" ancha @cerrar="emit('cerrar')">
    <form id="form-de-factura" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p class="text-sm" role="note">
        La factura se emite fuera de esta pantalla; aquí solo se anota a qué faltantes cubre.
        <template v-if="conLibroDeVentas">Recuerde registrarla también en el Libro de ventas.</template>
      </p>
      <LineasDeFaltanteElegibles v-model="edicion.lineas" :lineas="lineas" :error="errores.lineas" />
      <CamposDeFel
        v-model:serie-fel="edicion.serieFel"
        v-model:numero-fel="edicion.numeroFel"
        v-model:autorizacion-fel="edicion.autorizacionFel"
        :errores="errores"
      />
      <CampoTexto
        v-if="conMotivo"
        v-model="edicion.motivo"
        etiqueta="Motivo del cambio"
        requerido
        multilinea
        contar
        :longitud-maxima="300"
        :ayuda="AYUDA_DE_MOTIVO"
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" :disabled="enviando" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-factura" :cargando="enviando">{{ texto }}</BotonBase>
    </template>
  </VentanaModal>
</template>
