<script setup lang="ts">
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import AvisoDeReferencias from '../componentes/compartido/AvisoDeReferencias.vue';
import CamposDeSalidaEspecial from '../componentes/documentos/CamposDeSalidaEspecial.vue';
import SeccionDeRenglones from '../componentes/documentos/SeccionDeRenglones.vue';
import AvisoDeTrabajando from '../componentes/compartido/AvisoDeTrabajando.vue';
import { usarFormularioDeSalidaEspecial } from '../composables/documentos/usar-formulario-de-salida-especial';
import { VENTANAS_INVENTARIOS } from '../textos';

const router = useRouter();
const ventana = VENTANAS_INVENTARIOS.salidaEspecial;
const { edicion, catalogo, avisoDeReferencias, aviso, opcionesDeBodegas, enviando, errores, renglones, guardar } =
  usarFormularioDeSalidaEspecial();
const volver = {
  texto: `Volver a ${VENTANAS_INVENTARIOS.movimientos.titulo}`,
  ruta: { name: 'inventarios.movimientos' },
};
</script>

<template>
  <form class="space-y-4" novalidate @submit.prevent="guardar">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" :volver="volver" />
    <AvisoDeReferencias :texto="avisoDeReferencias" />
    <TarjetaBase>
      <CamposDeSalidaEspecial
        v-model="edicion"
        :errores="errores"
        :opciones-de-bodegas="opcionesDeBodegas"
        :aviso="aviso"
      />
    </TarjetaBase>
    <TarjetaBase>
      <SeccionDeRenglones
        :renglones="edicion.renglones"
        :catalogo="catalogo"
        :errores="errores"
        :con-costo="false"
        @agregar="renglones.agregar"
        @quitar="renglones.quitar"
        @elegir-articulo="renglones.alElegirArticulo"
        @leer="renglones.leerCodigo"
      />
    </TarjetaBase>
    <AvisoDeTrabajando :activo="enviando" />
    <div class="flex justify-end gap-2">
      <BotonBase variante="secundario" @click="router.push(volver.ruta)">Cancelar</BotonBase>
      <BotonBase tipo="submit" :cargando="enviando">Registrar salida especial</BotonBase>
    </div>
  </form>
</template>
