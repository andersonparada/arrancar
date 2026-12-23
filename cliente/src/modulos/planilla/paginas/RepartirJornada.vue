<script setup lang="ts">
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import AgregarAlReparto from '../componentes/jornadas/AgregarAlReparto.vue';
import AvisosDelReparto from '../componentes/jornadas/AvisosDelReparto.vue';
import BarraDelReparto from '../componentes/jornadas/BarraDelReparto.vue';
import PersonasDelReparto from '../componentes/jornadas/PersonasDelReparto.vue';
import ResultadoDeJornada from '../componentes/jornadas/ResultadoDeJornada.vue';
import { nombreDeLaCuadrilla } from '../composables/jornadas/situaciones';
import { usarReparto } from '../composables/jornadas/usar-reparto';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { VENTANAS_PLANILLA } from '../textos';

const props = defineProps<{ jornadaId: string }>();
const router = useRouter();
const reparto = usarReparto(props.jornadaId);
const { jornada, resultado, partes, personas } = reparto;
const buscar = personas.buscar;
const volver = {
  texto: 'Volver a la jornada',
  ruta: { name: 'planilla.jornadas.ficha', params: { jornadaId: props.jornadaId } },
};
</script>

<template>
  <div class="mx-auto max-w-2xl space-y-3">
    <EncabezadoPagina
      titulo="Repartir la jornada"
      :descripcion="jornada ? `${nombreDeLaCuadrilla(jornada)}, ${formatearFecha(jornada.fecha)}` : undefined"
      :volver="volver"
    />
    <p v-if="reparto.cargando.value && !jornada" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <ResultadoDeJornada v-else-if="resultado" titulo="Jornada repartida" :avisos="resultado.avisos">
      <BotonBase variante="secundario" @click="router.push(volver.ruta)">Ver la jornada</BotonBase>
      <BotonBase @click="router.push({ name: 'planilla.jornadas' })">
        Volver a {{ VENTANAS_PLANILLA.jornadas.titulo }}
      </BotonBase>
    </ResultadoDeJornada>
    <form v-else-if="jornada && !reparto.fallo.value" class="space-y-3" novalidate @submit.prevent="reparto.guardar">
      <BarraDelReparto :reparto="reparto" :jornada="jornada" />
      <PersonasDelReparto :reparto="reparto" :unidad="jornada.unidad" :hay-unidades="jornada.unidades !== null" />
      <AgregarAlReparto
        v-model="buscar"
        :hallados="personas.hallados.value"
        :fuera="personas.fuera.value"
        :datos="personas.datosParaAltas.value"
        :puede-dar-de-alta="personas.puedeDarDeAlta"
        @agregar="personas.agregar"
        @alta="personas.darDeAlta"
        @recargar="personas.recargarDatosParaAltas"
      />
      <AvisosDelReparto :avisos="reparto.avisosAntesDeGuardar.value" :no-ve="jornada.asistentesQueNoVe ?? 0" />
      <div
        class="sticky bottom-0 z-20 rounded-2xl bg-white/95 p-3 ring-1 ring-tierra-200 backdrop-blur dark:bg-tierra-900/95 dark:ring-tierra-700"
      >
        <BotonBase
          class="w-full"
          tipo="submit"
          :cargando="reparto.enviando.value"
          :deshabilitado="!reparto.cuadra.value || !partes.length || Boolean(jornada.asistentesQueNoVe)"
        >
          {{ reparto.cuadra.value ? 'Guardar el reparto' : reparto.textoDeLaBarra.value }}
        </BotonBase>
      </div>
    </form>
    <p v-else class="text-sm" role="alert">
      No se puede repartir esta jornada: puede estar anulada, ser de un contratista o no estar a su alcance. Vuelva a la
      jornada para ver su situación.
    </p>
  </div>
</template>
