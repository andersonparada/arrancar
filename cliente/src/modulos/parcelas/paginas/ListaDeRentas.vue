<script setup lang="ts">
import { CalendarCheck, SearchX } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import FiltrosDeRentas from '../componentes/rentas/FiltrosDeRentas.vue';
import GrupoDeCuotas from '../componentes/rentas/GrupoDeCuotas.vue';
import VentanaDeCuota from '../componentes/rentas/VentanaDeCuota.vue';
import { usarRentas } from '../composables/rentas/usar-rentas';
import { VENTANAS_PARCELAS } from '../textos';

const ventana = VENTANAS_PARCELAS.rentas;
const rentas = usarRentas();
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" />

    <FiltrosDeRentas
      v-model="rentas.filtros.value"
      :localidades="rentas.localidadesConocidas.value"
      :hay-filtros="rentas.hayFiltros.value"
      @limpiar="rentas.limpiarFiltros"
    />

    <p v-if="rentas.cargando.value" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!rentas.grupos.value.length && rentas.hayFiltros.value"
      :icono="SearchX"
      titulo="Ninguna cuota coincide"
      descripcion="Pruebe con otro estado o localidad, o quite los filtros."
    >
      <BotonBase variante="secundario" @click="rentas.limpiarFiltros">Quitar filtros</BotonBase>
    </EstadoVacio>
    <EstadoVacio
      v-else-if="!rentas.grupos.value.length"
      :icono="CalendarCheck"
      titulo="No hay rentas pendientes"
      descripcion="Las cuotas nacen al registrar un contrato con renta periódica. Cuando haya contratos con renta, aquí verá lo que vence."
    />
    <div v-else class="space-y-8">
      <GrupoDeCuotas
        v-for="grupo in rentas.grupos.value"
        :key="grupo.mes"
        :grupo="grupo"
        :hoy="rentas.hoy.value"
        @marcar="rentas.pedirMarca"
        @omitir="rentas.pedirOmision"
        @desmarcar="rentas.desmarcar"
      />
    </div>

    <VentanaDeCuota
      v-model="rentas.marca.value"
      tipo="marca"
      :errores="rentas.erroresDeMarca.value"
      :enviando="rentas.marcando.value"
      @cerrar="rentas.cerrarMarca"
      @guardar="rentas.guardarMarca"
    />
    <VentanaDeCuota
      v-model="rentas.omision.value"
      tipo="omision"
      :errores="rentas.erroresDeOmision.value"
      :enviando="rentas.omitiendo.value"
      @cerrar="rentas.cerrarOmision"
      @guardar="rentas.guardarOmision"
    />
  </div>
</template>
