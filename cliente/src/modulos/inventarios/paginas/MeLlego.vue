<script setup lang="ts">
import { Plus, Truck } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import AvisoDeReferencias from '../componentes/compartido/AvisoDeReferencias.vue';
import AvisoDeTrabajando from '../componentes/compartido/AvisoDeTrabajando.vue';
import CampoDeFotoDelVale from '../componentes/por-facturar/CampoDeFotoDelVale.vue';
import CamposDeMeLlego from '../componentes/por-facturar/CamposDeMeLlego.vue';
import RenglonLlegado from '../componentes/por-facturar/RenglonLlegado.vue';
import { usarMeLlego } from '../composables/por-facturar/usar-me-llego';
import { VENTANAS_INVENTARIOS } from '../textos';

const ventana = VENTANAS_INVENTARIOS.meLlego;
const volver = { texto: `Volver a ${ventana.lista}`, ruta: { name: 'inventarios.por-facturar' } };
const m = usarMeLlego();
const { edicion, foto, errores, enviando, catalogo, opciones, opcionesDeBodegas, avisoDeReferencias } = m;
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" :volver="volver" />
    <EstadoVacio
      v-if="opciones.sinProveedores.value"
      :icono="Truck"
      titulo="Todavía no hay proveedores"
      descripcion="Para anotar lo que llegó, primero registre al proveedor en Proveedores."
    />
    <form v-else class="max-w-xl space-y-4" novalidate @submit.prevent="m.guardar">
      <AvisoDeReferencias :texto="avisoDeReferencias" />
      <TarjetaBase class="space-y-3">
        <CamposDeMeLlego
          v-model="edicion"
          :proveedores="opciones.proveedores.value"
          :bodegas="opcionesDeBodegas"
          :errores="errores"
        />
      </TarjetaBase>
      <TarjetaBase v-for="(renglon, indice) in edicion.renglones" :key="renglon.clave">
        <RenglonLlegado
          v-model="edicion.renglones[indice]!"
          :indice="indice"
          :errores="errores"
          :articulos="m.opcionesDeProductos.value"
          :unidades="m.opcionesDeUnidades(renglon.articuloId)"
          :lotes="catalogo.opcionesDeLotesDe(renglon.articuloId)"
          :lleva-lotes="catalogo.articuloDe(renglon.articuloId)?.manejaLotes ?? false"
          :pide-vencimiento="m.pideVencimiento(renglon.articuloId)"
          :combustibles="opciones.combustibles.value"
          :ver-costos="m.verCostos"
          :se-puede-quitar="edicion.renglones.length > 1"
          @elegir-articulo="m.alElegirArticulo"
          @quitar="m.quitar(indice)"
        />
      </TarjetaBase>
      <BotonBase variante="secundario" :icono="Plus" @click="m.agregar">Otro producto</BotonBase>
      <CampoDeFotoDelVale v-model="foto" :error="errores.foto" />
      <AvisoDeTrabajando :activo="enviando" />
      <BotonBase tipo="submit" class="w-full" :cargando="enviando">Anotar lo que llegó</BotonBase>
    </form>
  </div>
</template>
