<script setup lang="ts">
import { Save } from 'lucide-vue-next';
import { useRoute, useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import CamposDeJornada from '../componentes/jornadas/CamposDeJornada.vue';
import ResultadoDeJornada from '../componentes/jornadas/ResultadoDeJornada.vue';
import { fechaDeHoy } from '../composables/cifras/fecha-de-hoy';
import { usarAnotarJornada } from '../composables/jornadas/usar-anotar-jornada';
import { VENTANAS_PLANILLA } from '../textos';

const ventana = VENTANAS_PLANILLA.jornadas;
const router = useRouter();
const corrige = (useRoute().query.corrige as string | undefined) ?? null;
const anotacion = usarAnotarJornada(corrige);
const { edicion, errores, opciones, resultado } = anotacion;
const volver = { texto: `Volver a ${ventana.titulo}`, ruta: { name: 'planilla.jornadas' } };
const repartir = () =>
  router.push({ name: 'planilla.jornadas.repartir', params: { jornadaId: resultado.value!.jornada.id } });
</script>

<template>
  <div class="mx-auto max-w-2xl space-y-4">
    <EncabezadoPagina :titulo="corrige ? 'Corregir jornada' : ventana.nueva" :volver="volver" />
    <p v-if="anotacion.cargando.value" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <ResultadoDeJornada
      v-else-if="resultado"
      :titulo="corrige ? 'Jornada corregida' : 'Jornada anotada'"
      :avisos="resultado.avisos"
    >
      <BotonBase variante="secundario" @click="router.push(volver.ruta)">Después</BotonBase>
      <BotonBase v-if="!corrige" variante="secundario" @click="anotacion.otra">Anotar otra</BotonBase>
      <BotonBase v-if="anotacion.puedeRepartir && resultado.jornada.clase === 'propia'" @click="repartir">
        Repartir ahora
      </BotonBase>
    </ResultadoDeJornada>
    <EstadoVacio
      v-else-if="!opciones.cuadrillas.length && !corrige"
      titulo="No hay cuadrillas abiertas"
      :icono="Save"
      descripcion="Cree o reabra una cuadrilla en Planilla, Cuadrillas, y después anote aquí sus jornadas."
    />
    <form v-else-if="!anotacion.fallo.value" class="space-y-4" novalidate @submit.prevent="anotacion.guardar">
      <TarjetaBase>
        <CamposDeJornada
          v-model="edicion"
          :errores="errores"
          :cuadrillas="anotacion.cuadrillas.value"
          :cuadrilla="anotacion.cuadrilla.value"
          :opciones="opciones"
          :tope="anotacion.tope.value"
          :hoy="fechaDeHoy()"
          :corrigiendo="!!corrige"
          @cuadrilla="anotacion.elegirCuadrilla"
          @personas="anotacion.ponerPersonas"
        />
      </TarjetaBase>
      <div
        class="sticky bottom-0 z-20 rounded-2xl bg-white/95 p-3 ring-1 ring-tierra-200 backdrop-blur dark:bg-tierra-900/95 dark:ring-tierra-700"
      >
        <BotonBase
          class="w-full"
          tipo="submit"
          :icono="Save"
          :cargando="anotacion.enviando.value"
          :deshabilitado="!edicion.cuadrillaId"
        >
          {{ corrige ? 'Anular la anterior y guardar' : 'Guardar jornada' }}
        </BotonBase>
      </div>
    </form>
  </div>
</template>
