<script setup lang="ts">
import { computed } from 'vue';
import { Lock, TriangleAlert } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AnioCerrado from '../componentes/anio/AnioCerrado.vue';
import CierreRevisado from '../componentes/anio/CierreRevisado.vue';
import ReversasDelAnio from '../componentes/anio/ReversasDelAnio.vue';
import VentanaDeReapertura from '../componentes/VentanaDeReapertura.vue';
import { comoReabrir, pasosParaReabrir, textoDeReaperturaDelAnio } from '../composables/logica-del-anio';
import { usarCierreDelAnio } from '../composables/usar-cierre-del-anio';
import { VENTANAS_CONTABILIDAD } from '../textos';

const props = defineProps<{ ejercicio: string }>();
const anio = computed(() => Number(props.ejercicio));
const p = usarCierreDelAnio(anio);
const volver = {
  texto: `Volver a ${VENTANAS_CONTABILIDAD.cierre.titulo}`,
  ruta: { name: 'contabilidad.cierre' },
};
const explicacion = computed(() =>
  p.reabrible.value
    ? ''
    : comoReabrir(pasosParaReabrir(p.periodos.value, anio.value), anio.value, p.puedeReabrir.value),
);
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="`Cierre del año ${anio}`" :volver="volver" />

    <p v-if="p.cargando.value" class="text-sm text-tierra-500" role="status">
      Revisando el año y procesando lo pendiente…
    </p>
    <EstadoVacio
      v-else-if="p.fallo.value"
      :icono="TriangleAlert"
      titulo="No se pudo revisar el año"
      :descripcion="p.fallo.value"
      role="alert"
    >
      <BotonBase variante="secundario" @click="p.cargar">Reintentar</BotonBase>
    </EstadoVacio>
    <template v-else>
      <ReversasDelAnio
        v-if="p.reapertura.reversas.value.length"
        :ejercicio="anio"
        :reversas="p.reapertura.reversas.value"
      />
      <AnioCerrado
        v-if="p.cierre.value?.cerrado"
        :cierre="p.cierre.value"
        :reabrible="p.reabrible.value"
        :como-reabrir="explicacion"
        @reabrir="p.reapertura.pedir"
      />
      <CierreRevisado
        v-else-if="p.revision.value"
        v-model:motivo="p.motivo.value"
        :revision="p.revision.value"
        :puede-cerrar="p.puedeCerrar.value"
        :enviando="p.enviando.value"
        :errores="p.errores.value"
        @cerrar="p.cerrar"
        @revisar="p.cargar"
      />
      <EstadoVacio
        v-else
        :icono="Lock"
        :titulo="`El año ${anio} sigue abierto`"
        descripcion="Para revisarlo y cerrarlo se necesita el permiso de revisar y cerrar el año. Pídalo a quien administra los usuarios."
      />
    </template>

    <VentanaDeReapertura
      v-model:motivo="p.reapertura.motivo.value"
      :abierta="p.reapertura.abierta.value"
      :titulo="`Reabrir el año ${anio}`"
      :resumen="textoDeReaperturaDelAnio(anio)"
      :enviando="p.reapertura.enviando.value"
      :errores="p.reapertura.errores.value"
      @cerrar="p.reapertura.cerrar"
      @guardar="p.reapertura.guardar"
    />
  </div>
</template>
