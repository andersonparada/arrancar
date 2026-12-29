<script setup lang="ts">
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import { AYUDA_PRODUCCION } from '../ayuda';
import CostosPendientes from '../componentes/costos/CostosPendientes.vue';
import PuestasAlDia from '../componentes/costos/PuestasAlDia.vue';
import VentanaParaDeshacer from '../componentes/costos/VentanaParaDeshacer.vue';
import { usarCostosPorPonerAlDia } from '../composables/costos/usar-costos-por-poner-al-dia';
import { VENTANAS_PRODUCCION } from '../textos';

const ventana = VENTANAS_PRODUCCION.costos;
const { datos, cargando, fallo, poniendo, puedeActualizar, faltanBodegas, ponerAlDia, ...deshecho } =
  usarCostosPorPonerAlDia();
const { porDeshacer, motivo, deshaciendo, errores, pedirDeshacer, deshacer } = deshecho;
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" :ayuda="AYUDA_PRODUCCION.costos" />
    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <template v-else-if="!fallo">
      <CostosPendientes
        :pendientes="datos.pendientes"
        :puede-actualizar="puedeActualizar"
        :faltan-bodegas="faltanBodegas"
        :solo-algunas="!datos.veTodasLasBodegas"
        :poniendo="poniendo"
        @poner-al-dia="ponerAlDia"
      />
      <PuestasAlDia :puestas="datos.actualizaciones" :puede-actualizar="puedeActualizar" @deshacer="pedirDeshacer" />
    </template>
    <VentanaParaDeshacer
      v-model="motivo"
      :puesta="porDeshacer"
      :enviando="deshaciendo"
      :error="errores.motivo"
      @guardar="deshacer"
      @cerrar="porDeshacer = null"
    />
  </div>
</template>
