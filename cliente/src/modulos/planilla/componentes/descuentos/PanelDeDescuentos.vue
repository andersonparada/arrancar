<script setup lang="ts">
import { computed } from 'vue';
import { HandCoins, MinusCircle, Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { vacioDeDescuentos } from '../../ayuda';
import type { usarDescuentos } from '../../composables/descuentos/usar-descuentos';
import FiltrosDeDescuentos from './FiltrosDeDescuentos.vue';
import TarjetaDeDescuento from './TarjetaDeDescuento.vue';
import VentanasDeDescuentos from './VentanasDeDescuentos.vue';

/**
 * Los descuentos con sus filtros, sus tarjetas y sus ventanas. Sirve para toda la empresa y para la ficha de una persona
 * (`nombreFijo`): la misma pantalla, el mismo comportamiento.
 */
const props = defineProps<{ pantalla: ReturnType<typeof usarDescuentos>; nombreFijo: string | null }>();
const { filtros, visibles, descuentos, cargando, permisos, personas, conteo } = props.pantalla;

const vacio = vacioDeDescuentos(usarSesion().puede('planilla.embargos.ver'));
const porPagar = computed(() => conteo.value.por_pagar);
const sinNada = computed(
  () => descuentos.value.length === 0 && filtros.value.clase === null && filtros.value.estado === 'activos',
);
</script>

<template>
  <section class="space-y-3" aria-label="Descuentos">
    <div class="flex flex-wrap items-center justify-end gap-2">
      <BotonBase v-if="permisos.crear" variante="secundario" :icono="Plus" @click="pantalla.descuento.abrir()">
        Registrar descuento
      </BotonBase>
      <BotonBase v-if="permisos.pagarAnticipos" :icono="HandCoins" @click="pantalla.anticipo.abrir()">
        Registrar y pagar anticipo
      </BotonBase>
    </div>
    <p
      v-if="porPagar > 0 && permisos.pagarAnticipos"
      class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10"
      role="status"
    >
      Hay {{ porPagar }} {{ porPagar === 1 ? 'anticipo' : 'anticipos' }} por pagar: no se descuentan hasta que se
      paguen.
    </p>
    <FiltrosDeDescuentos v-model="filtros" :con-busqueda="nombreFijo === null" />
    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio v-else-if="sinNada" :icono="MinusCircle" :titulo="vacio.titulo" :descripcion="vacio.descripcion" />
    <p v-else-if="!visibles.length" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">
      Ningún descuento coincide con lo que eligió. Para ver también los terminados y los anulados, elija «Todos» en el
      estado.
    </p>
    <ul v-else class="grid gap-3 md:grid-cols-2">
      <li v-for="descuento in visibles" :key="descuento.id">
        <TarjetaDeDescuento
          :descuento="descuento"
          :persona="nombreFijo === null ? personas.nombreDe(descuento.trabajadorId) : null"
          :acciones="pantalla.accionesDe(descuento)"
          @corregir="pantalla.descuento.abrir(descuento)"
          @terminar="pantalla.cierre.abrir('terminar', descuento)"
          @anular="pantalla.cierre.abrir('anular', descuento)"
          @pagar="pantalla.pago.abrir(descuento)"
          @abonos="pantalla.abonos.abrir(descuento)"
          @reintegros="pantalla.reintegros.abrir(descuento)"
          @condonaciones="pantalla.condonaciones.abrir(descuento)"
          @resoluciones="pantalla.resoluciones.abrir(descuento)"
          @corregir-orden="pantalla.correccionDeOrden.abrir(descuento)"
          @otro-igual="pantalla.descuento.abrirComoOtroIgual(descuento)"
        />
      </li>
    </ul>
    <VentanasDeDescuentos :pantalla="pantalla" :nombre-fijo="nombreFijo" />
  </section>
</template>
