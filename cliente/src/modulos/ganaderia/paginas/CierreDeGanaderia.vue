<script setup lang="ts">
import { History, Lock, LockOpen, TriangleAlert } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import HistorialDeCierres from '../componentes/cierre/HistorialDeCierres.vue';
import VentanaDeCambioDeCierre from '../componentes/cierre/VentanaDeCambioDeCierre.vue';
import { usarCierreDeGanaderia } from '../composables/cierre/usar-cierre-de-ganaderia';
import { VENTANAS_GANADERIA } from '../textos';

/** Cierre de Ganadería: hasta qué fecha está cerrada, cerrar, reabrir con motivo y el historial. */
const { estado, cargando, fallo, cargar, cambio } = usarCierreDeGanaderia();
const ventana = VENTANAS_GANADERIA.cierre;
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" />

    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="fallo"
      :icono="TriangleAlert"
      titulo="No se pudo consultar el cierre"
      descripcion="No sabemos todavía hasta qué fecha está cerrada Ganadería. Vuelva a intentarlo."
      role="alert"
    >
      <BotonBase variante="secundario" @click="cargar">Reintentar</BotonBase>
    </EstadoVacio>
    <template v-else>
      <TarjetaBase class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p class="text-xs text-tierra-500">Cerrado hasta</p>
          <p class="text-xl font-semibold">
            {{ estado.cerradoHasta ? formatearFecha(estado.cerradoHasta) : 'Nunca se ha cerrado' }}
          </p>
        </div>
        <div class="flex flex-wrap gap-2">
          <BotonBase
            v-if="estado.cerradoHasta"
            v-permiso="'ganaderia.periodos.reabrir'"
            variante="secundario"
            :icono="LockOpen"
            @click="cambio.abrir('reabrir')"
          >
            Reabrir
          </BotonBase>
          <BotonBase v-permiso="'ganaderia.periodos.cerrar'" :icono="Lock" @click="cambio.abrir('cerrar')">
            Cerrar
          </BotonBase>
        </div>
      </TarjetaBase>

      <h2 class="text-sm font-semibold text-tierra-600 dark:text-tierra-300">Historial</h2>
      <HistorialDeCierres v-if="estado.historial.length" :historial="estado.historial" />
      <EstadoVacio
        v-else
        :icono="History"
        titulo="Todavía no hay cierres"
        descripcion="Cierre después del 30-06 y del 31-12, cuando las existencias ya se informaron a la SAT, para que nadie las cambie por error."
      />
    </template>

    <VentanaDeCambioDeCierre
      v-model="cambio.edicion.value"
      :maximo="cambio.maximo.value"
      :enviando="cambio.enviando.value"
      :errores="cambio.errores.value"
      @cerrar="cambio.cerrarVentana"
      @guardar="cambio.guardar"
    />
  </div>
</template>
