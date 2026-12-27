<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import CamposDeCompra from '../componentes/salidas/CamposDeCompra.vue';
import VentanaDeAvisos from '../componentes/salidas/VentanaDeAvisos.vue';
import { usarFormularioDeCompra } from '../composables/salidas/usar-formulario-de-compra';
import { usarResultadoDeRegistro } from '../composables/salidas/usar-resultado-de-registro';
import { VENTANAS_GANADERIA } from '../textos';

/** Registrar una compra de ganado: los datos, los animales que entran y, al guardar, el resumen para confirmar. */
const f = usarFormularioDeCompra();
const resultado = usarResultadoDeRegistro((compraId) => ({ name: 'ganaderia.compras.ficha', params: { compraId } }));
const volver = { texto: `Volver a ${VENTANAS_GANADERIA.compras.titulo}`, ruta: { name: 'ganaderia.compras' } };

async function guardar(): Promise<void> {
  const hecho = await f.guardar();
  if (hecho) await resultado.terminar(hecho);
}
</script>

<template>
  <form class="space-y-4" @submit.prevent="guardar">
    <EncabezadoPagina :titulo="VENTANAS_GANADERIA.compras.nueva" :volver="volver" />
    <CamposDeCompra
      v-model="f.edicion.value"
      :errores="f.errores.value"
      :fincas="f.catalogos.fincas.value"
      :terceros="f.catalogos.terceros.value"
      :razas="f.razas.value"
      :potreros="f.catalogos.potreros.value"
      :especies="f.habilitadas.value"
      :unidad-de-peso="f.unidad.value"
      :cabezas="f.lotes"
      @agregar="f.agregarAnimales"
      @agregar-varios="f.agregarVarios"
      @quitar="f.quitarAnimal"
    />
    <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      <BotonBase variante="secundario" @click="$router.back()">Cancelar</BotonBase>
      <BotonBase tipo="submit" :cargando="f.enviando.value">Registrar la compra</BotonBase>
    </div>
    <VentanaDeAvisos
      :abierta="resultado.abierta.value"
      titulo="Compra registrada"
      :avisos="resultado.avisos.value"
      @continuar="resultado.continuar"
    />
  </form>
</template>
