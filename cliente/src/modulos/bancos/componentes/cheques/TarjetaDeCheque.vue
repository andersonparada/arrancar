<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { detallesDeAvisos } from '../../composables/cheques/avisos-de-cheque';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { insigniaDeCheque } from '../../composables/cheques/insignia-de-cheque';
import { detallesDeChequeDeChequera } from '../../composables/cheques/detalles-de-cheque';
import type { Cheque } from '../../servicios/cheques.api';
import AccionesDeImpresionDeCheque from './AccionesDeImpresionDeCheque.vue';

const props = defineProps<{ registro: Cheque }>();
/** Un cheque de su chequera. «Anular» y «Blanquear» aparecen solo si el servidor dice que se puede. */
const emit = defineEmits<{
  anular: [];
  blanquear: [];
  imprimir: [];
  reimprimir: [];
  historial: [];
  pasar: [];
}>();

const sesion = usarSesion();
const acceso = { moduloActivo: sesion.moduloActivo, puede: sesion.puede };
const detalles = computed(() => [
  ...detallesDeChequeDeChequera(props.registro),
  ...detallesDeAvisos(props.registro, acceso),
]);
</script>

<template>
  <TarjetaDeRegistro
    :titulo="`Cheque No. ${registro.numero}`"
    :detalles="detalles"
    permiso="bancos.cheques.anular"
    :insignia="insigniaDeCheque(registro)"
    sin-editar
  >
    <template #acciones-extra>
      <AccionesDeImpresionDeCheque
        :puede-imprimir="registro.puedeImprimir"
        :puede-reimprimir="registro.puedeReimprimir"
        :puede-pasar-a-otro-formulario="registro.puedePasarAOtroFormulario"
        :puede-declarar-extraviado="registro.puedeDeclararExtraviado"
        :impreso="registro.impresoEn !== null"
        @imprimir="emit('imprimir')"
        @reimprimir="emit('reimprimir')"
        @historial="emit('historial')"
        @pasar="emit('pasar')"
      />
      <BotonBase
        v-if="registro.puedeAnular"
        v-permiso="'bancos.cheques.anular'"
        variante="fantasma"
        pequeno
        @click="emit('anular')"
      >
        Anular
      </BotonBase>
      <BotonBase
        v-if="registro.puedeBlanquear"
        v-permiso="'bancos.cheques.blanquear'"
        variante="fantasma"
        pequeno
        @click="emit('blanquear')"
      >
        Blanquear
      </BotonBase>
    </template>
  </TarjetaDeRegistro>
</template>
