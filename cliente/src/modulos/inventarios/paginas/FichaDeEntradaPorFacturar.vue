<script setup lang="ts">
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import AccionesDeLaEntrada from '../componentes/por-facturar/AccionesDeLaEntrada.vue';
import ProductosYMovimientos from '../componentes/por-facturar/ProductosYMovimientos.vue';
import SenalesDeLaEntrada from '../componentes/por-facturar/SenalesDeLaEntrada.vue';
import VentanasDeLaEntrada from '../componentes/por-facturar/VentanasDeLaEntrada.vue';
import { usarFichaPorFacturar } from '../composables/por-facturar/usar-ficha-por-facturar';
import { VENTANAS_INVENTARIOS } from '../textos';

const props = defineProps<{ documentoId: string }>();
const volver = {
  texto: `Volver a ${VENTANAS_INVENTARIOS.meLlego.lista}`,
  ruta: { name: 'inventarios.por-facturar' },
};
const f = usarFichaPorFacturar(props.documentoId);
const { entrada, cargando, datos, lineas, posteriores, senales, pendiente } = f;
const { motivo, precio, devolucion, baja, sinFactura } = f;
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="entrada ? `Entrada n.º ${entrada.numero}` : 'Entrada'" :volver="volver" />
    <p v-if="cargando && !entrada" class="text-sm text-tierra-500">Cargando…</p>
    <template v-if="entrada">
      <SenalesDeLaEntrada :senales="senales" />
      <AccionesDeLaEntrada
        :entrada="entrada"
        :pendiente="pendiente"
        :ver-costos="f.verCostos"
        :subiendo="f.foto.subiendo.value"
        @precio="precio.abrir(entrada)"
        @devolver="devolucion.abrir(entrada)"
        @sin-factura="sinFactura.abrir"
        @baja="baja.abrir(entrada)"
        @anular="f.anular"
        @ver-foto="f.foto.ver"
        @elegir-foto="f.foto.elegir"
      />
      <p v-if="pendiente" class="text-sm text-tierra-600 dark:text-tierra-300">
        Cuando venga la factura, regístrela en Compras. Después, en «Por recibir», toque «¿De qué entrada es?» y escoja
        esta.
      </p>
      <DatosDelRegistro :detalles="datos" />
      <ProductosYMovimientos :lineas="lineas" :posteriores="posteriores" @deshacer="f.deshacer" />
    </template>
    <VentanasDeLaEntrada
      :motivo="motivo"
      :precio="precio"
      :devolucion="devolucion"
      :baja="baja"
      :sin-factura="sinFactura"
    />
  </div>
</template>
