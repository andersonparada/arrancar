<script setup lang="ts">
import { CalendarCheck, CalendarClock, TriangleAlert } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import TarjetaDelAnio from '../componentes/anio/TarjetaDelAnio.vue';
import TarjetaDePeriodo from '../componentes/TarjetaDePeriodo.vue';
import VentanaDeReapertura from '../componentes/VentanaDeReapertura.vue';
import VentanaDeRevisionDeMes from '../componentes/VentanaDeRevisionDeMes.vue';
import { mesTerminado, nombreDelPeriodo } from '../composables/logica-de-cierre';
import { usarCierreDeMes } from '../composables/usar-cierre-de-mes';
import { VENTANAS_CONTABILIDAD } from '../textos';

const ventana = VENTANAS_CONTABILIDAD.cierre;
const hoy = new Date().toLocaleDateString('en-CA');
const { estado, ejercicios, cargando, fallo, cargar, reabrible, revision, reapertura, regeneracion } =
  usarCierreDeMes();
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" />

    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="fallo"
      :icono="TriangleAlert"
      titulo="No se pudo cargar el cierre de mes"
      descripcion="No sabemos todavía qué meses están cerrados. Vuelva a intentarlo."
      role="alert"
    >
      <BotonBase variante="secundario" @click="cargar">Reintentar</BotonBase>
    </EstadoVacio>
    <template v-else>
      <div v-if="estado.ejercicioPorCerrar" v-permiso="'contabilidad.ejercicios.cerrar'">
        <TarjetaDelAnio :ejercicio="estado.ejercicioPorCerrar" :hoy="hoy" />
      </div>
      <TarjetaBase v-if="estado.siguienteMes" class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p class="text-xs text-tierra-500">Siguiente mes por cerrar</p>
          <p class="text-xl font-semibold">{{ nombreDelPeriodo(estado.siguienteMes) }}</p>
          <p v-if="!mesTerminado(estado.siguienteMes, hoy)" class="text-xs text-tierra-500">
            Todavía no termina: podrá cerrarlo desde el día siguiente a su último día.
          </p>
        </div>
        <BotonBase
          v-if="mesTerminado(estado.siguienteMes, hoy)"
          v-permiso="'contabilidad.periodos.cerrar'"
          :icono="CalendarCheck"
          @click="revision.abrir(estado.siguienteMes)"
        >
          Revisar y cerrar
        </BotonBase>
      </TarjetaBase>
      <EstadoVacio
        v-else
        :icono="CalendarClock"
        titulo="Todavía no hay un mes por cerrar"
        descripcion="La contabilidad de esta empresa aún no tiene fecha de inicio. Defínala en «Inicio de la contabilidad» y vuelva."
      />

      <section v-for="grupo in ejercicios" :key="grupo.ejercicio" :aria-label="`Ejercicio ${grupo.ejercicio}`">
        <h2 class="mb-2 text-sm font-semibold text-tierra-600 dark:text-tierra-300">Ejercicio {{ grupo.ejercicio }}</h2>
        <ul class="grid grid-cols-1 gap-3 md:grid-cols-2">
          <li v-for="periodo in grupo.periodos" :key="periodo.mes">
            <TarjetaDePeriodo
              :periodo="periodo"
              :reabrible="reabrible(periodo)"
              :ocupado="regeneracion.regenerando.value"
              @reabrir="reapertura.pedir(periodo)"
              @regenerar="regeneracion.regenerar(periodo)"
            />
          </li>
        </ul>
      </section>
    </template>

    <VentanaDeRevisionDeMes
      v-model:motivo="revision.motivo.value"
      :abierta="revision.periodo.value !== null"
      :titulo="revision.titulo.value"
      :revision="revision.revision.value"
      :revisando="revision.revisando.value"
      :enviando="revision.enviando.value"
      :puede-cerrar="revision.puedeCerrar.value"
      :errores="revision.errores.value"
      @cerrar="revision.descartar"
      @confirmar="revision.cerrar"
    />
    <VentanaDeReapertura
      v-model:motivo="reapertura.motivo.value"
      :abierta="reapertura.periodo.value !== null"
      :titulo="reapertura.titulo.value"
      :resumen="reapertura.resumen.value"
      :enviando="reapertura.enviando.value"
      :errores="reapertura.errores.value"
      @cerrar="reapertura.cerrar"
      @guardar="reapertura.guardar"
    />
  </div>
</template>
