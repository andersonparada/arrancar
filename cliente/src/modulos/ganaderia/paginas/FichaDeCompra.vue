<script setup lang="ts">
import { Ban } from 'lucide-vue-next';
import { reactive } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import DocumentosDeRespaldo from '../componentes/salidas/DocumentosDeRespaldo.vue';
import FacturasDeLaCompra from '../componentes/salidas/FacturasDeLaCompra.vue';
import ListaDeEnlaces from '../componentes/salidas/ListaDeEnlaces.vue';
import VentanaDeAnulacion from '../componentes/salidas/VentanaDeAnulacion.vue';
import VentanaDeLineasDelLibro from '../componentes/salidas/VentanaDeLineasDelLibro.vue';
import { detallesDeCompra, tituloDeCompra } from '../composables/salidas/detalles-de-salidas';
import { enlacesDeAnimalesDeCompra } from '../composables/salidas/enlaces-de-salidas';
import { usarFichaDeCompra } from '../composables/salidas/usar-ficha-de-compra';
import { VENTANAS_GANADERIA } from '../textos';

/** La ficha de una compra de ganado: sus datos, sus animales, la factura del libro y los papeles que la respaldan. */
const props = defineProps<{ compraId: string }>();
const f = usarFichaDeCompra(props.compraId);
const { ficha } = f;
const anulacion = reactive(f.anulacion);
const lineas = reactive(f.lineas);
const sesion = usarSesion();
const volver = { texto: `Volver a ${VENTANAS_GANADERIA.compras.titulo}`, ruta: { name: 'ganaderia.compras' } };
</script>

<template>
  <div v-if="ficha" class="space-y-4">
    <EncabezadoPagina :titulo="tituloDeCompra(ficha)" :descripcion="ficha.proveedor" :volver="volver">
      <InsigniaBase v-if="ficha.estado === 'anulado'" tono="rojo">Anulada</InsigniaBase>
      <BotonBase
        v-if="ficha.estado === 'vigente'"
        v-permiso="'ganaderia.compras.anular'"
        variante="secundario"
        :icono="Ban"
        @click="anulacion.abrir(ficha)"
      >
        Anular la compra
      </BotonBase>
    </EncabezadoPagina>

    <DatosDelRegistro :detalles="detallesDeCompra(ficha, f.mostrarPeso, f.nombreDeFinca(ficha.localidadId))" />
    <FacturasDeLaCompra
      :lineas="ficha.lineas"
      :cerrado="ficha.estado === 'anulado'"
      @ligar="lineas.abrir"
      @quitar="f.quitar"
    />
    <ListaDeEnlaces
      v-if="!ficha.lineasDeLote?.length"
      titulo="Animales de la compra"
      :elementos="enlacesDeAnimalesDeCompra(ficha.animales, sesion.puede('ganaderia.animales.ver'))"
      vacio="Esta compra ya no tiene animales: se eliminaron al anularla."
    />
    <DocumentosDeRespaldo
      :documentos="ficha.documentos"
      permiso-escribir="ganaderia.compras.editar"
      :controlador="f.documentos"
      :cerrado="ficha.estado === 'anulado'"
      ayuda="La guía de movilización y la carta de venta del vendedor."
    />

    <VentanaDeLineasDelLibro
      v-model="lineas.edicion"
      :disponibles="lineas.disponibles"
      :cargando="lineas.cargando"
      :puede-filtrar-por-vendedor="lineas.puedeFiltrarPorVendedor"
      :errores="lineas.errores"
      :enviando="lineas.enviando"
      @cerrar="lineas.edicion.abierta = false"
      @guardar="lineas.guardar"
    />
    <VentanaDeAnulacion
      v-model="anulacion.edicion"
      titulo="Anular la compra"
      :rotulo="tituloDeCompra(ficha)"
      consecuencia="Los animales que entraron por esta compra se eliminan del hato (con sus pesajes) y las facturas ligadas quedan libres. Solo se puede si los animales no tienen otros eventos ni bajas."
      boton="Anular la compra"
      :errores="anulacion.errores"
      :enviando="anulacion.enviando"
      @cerrar="anulacion.edicion.abierta = false"
      @guardar="anulacion.guardar"
    />
  </div>
  <p v-else-if="f.cargando.value" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <FichaNoEncontrada v-else titulo="Compra de ganado" :volver="volver" />
</template>
