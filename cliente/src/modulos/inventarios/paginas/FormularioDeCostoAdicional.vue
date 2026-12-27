<script setup lang="ts">
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import CamposDeCostoAdicional from '../componentes/costos-adicionales/CamposDeCostoAdicional.vue';
import ElegirBaseDelReparto from '../componentes/costos-adicionales/ElegirBaseDelReparto.vue';
import EntradasARepartir from '../componentes/costos-adicionales/EntradasARepartir.vue';
import AvisoDeTrabajando from '../componentes/compartido/AvisoDeTrabajando.vue';
import AyudaDeObraEnUso from '../componentes/compartido/AyudaDeObraEnUso.vue';
import { usarFormularioDeCostoAdicional } from '../composables/costos-adicionales/usar-formulario-de-costo-adicional';
import { VENTANAS_INVENTARIOS } from '../textos';

const router = useRouter();
const ventana = VENTANAS_INVENTARIOS.costoAdicional;
const {
  edicion,
  conLibro,
  entradas,
  opcionesDeLineas,
  enviando,
  errores,
  alternar,
  marcarVisibles,
  desmarcarVisibles,
  guardar,
} = usarFormularioDeCostoAdicional();
const volver = {
  texto: `Volver a ${VENTANAS_INVENTARIOS.movimientos.titulo}`,
  ruta: { name: 'inventarios.movimientos' },
};
</script>

<template>
  <form class="space-y-4" novalidate @submit.prevent="guardar">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" :volver="volver" />
    <TarjetaBase>
      <CamposDeCostoAdicional
        v-model="edicion"
        :errores="errores"
        :opciones-de-lineas="opcionesDeLineas"
        :con-libro="conLibro"
      />
    </TarjetaBase>
    <TarjetaBase class="space-y-4">
      <ElegirBaseDelReparto v-model="edicion.base" />
      <EntradasARepartir
        v-model:partes="edicion.partes"
        v-model:busqueda="entradas.busqueda.value"
        v-model:desde="entradas.desde.value"
        v-model:con-saldos="entradas.conSaldos.value"
        :entradas="entradas.visibles.value"
        :hay-entradas="entradas.todas.value.length > 0"
        :elegidas="edicion.elegidas"
        :base="edicion.base"
        :monto="edicion.monto"
        :cargando="entradas.cargando.value"
        :error="errores.entradas"
        @alternar="alternar"
        @marcar-todas="marcarVisibles"
        @quitar-todas="desmarcarVisibles"
      />
    </TarjetaBase>
    <AyudaDeObraEnUso registro="costo" />
    <AvisoDeTrabajando :activo="enviando" />
    <div class="flex justify-end gap-2">
      <BotonBase variante="secundario" @click="router.push(volver.ruta)">Cancelar</BotonBase>
      <BotonBase tipo="submit" :cargando="enviando">Registrar costo adicional</BotonBase>
    </div>
  </form>
</template>
