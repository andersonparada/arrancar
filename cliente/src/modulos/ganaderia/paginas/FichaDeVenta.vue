<script setup lang="ts">
import { Ban } from 'lucide-vue-next';
import { reactive } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import DocumentoDeLaVenta from '../componentes/salidas/DocumentoDeLaVenta.vue';
import DocumentosDeRespaldo from '../componentes/salidas/DocumentosDeRespaldo.vue';
import ListaDeEnlaces from '../componentes/salidas/ListaDeEnlaces.vue';
import VentanaDeAnulacion from '../componentes/salidas/VentanaDeAnulacion.vue';
import VentanaDeLigaDeVenta from '../componentes/salidas/VentanaDeLigaDeVenta.vue';
import { detallesDeVenta, tituloDeVenta } from '../composables/salidas/detalles-de-salidas';
import { enlacesDeBajasDeVenta } from '../composables/salidas/enlaces-de-salidas';
import { consecuenciaDeAnularVenta } from '../composables/salidas/textos-de-salidas';
import { usarFichaDeVenta } from '../composables/salidas/usar-ficha-de-venta';
import { VENTANAS_GANADERIA } from '../textos';

/** La ficha de una venta de ganado: sus datos, su documento (el pendiente más importante), sus animales y sus papeles. */
const props = defineProps<{ ventaId: string }>();
const f = usarFichaDeVenta(props.ventaId);
const { ficha } = f;
const anulacion = reactive(f.anulacion);
const liga = reactive(f.liga);
const sesion = usarSesion();
const volver = { texto: `Volver a ${VENTANAS_GANADERIA.ventas.titulo}`, ruta: { name: 'ganaderia.ventas' } };
</script>

<template>
  <div v-if="ficha" class="space-y-4">
    <EncabezadoPagina :titulo="tituloDeVenta(ficha)" :descripcion="ficha.cliente" :volver="volver">
      <InsigniaBase v-if="ficha.estado === 'anulado'" tono="rojo">Anulada</InsigniaBase>
      <BotonBase
        v-if="ficha.estado === 'vigente'"
        v-permiso="'ganaderia.ventas.anular'"
        variante="secundario"
        :icono="Ban"
        @click="anulacion.abrir(ficha)"
      >
        Anular la venta
      </BotonBase>
    </EncabezadoPagina>

    <DocumentoDeLaVenta :venta="ficha" @ligar="liga.abrir(ficha)" @desligar="liga.desligar(ficha)" />
    <DatosDelRegistro :detalles="detallesDeVenta(ficha, f.peso.value, f.nombreDeFinca(ficha.localidadId))" />
    <ListaDeEnlaces
      :titulo="ficha.bajas.some((baja) => baja.loteId) ? 'Cabezas vendidas' : 'Animales vendidos'"
      :elementos="enlacesDeBajasDeVenta(ficha.bajas, sesion.puede('ganaderia.bajas.ver'))"
      vacio="No hay animales en esta venta."
    />
    <DocumentosDeRespaldo
      :documentos="ficha.documentos"
      permiso-escribir="ganaderia.ventas.ligar"
      :controlador="f.documentos"
      :cerrado="ficha.estado === 'anulado'"
      ayuda="La guía de movilización y la carta de venta que acompañan al ganado."
    />

    <VentanaDeLigaDeVenta
      v-model="liga.edicion"
      :modulos="liga.modulos"
      :errores="liga.errores"
      :enviando="liga.enviando"
      @cerrar="liga.edicion.abierta = false"
      @guardar="liga.guardar"
    />
    <VentanaDeAnulacion
      v-model="anulacion.edicion"
      titulo="Anular la venta"
      :rotulo="tituloDeVenta(ficha)"
      :consecuencia="consecuenciaDeAnularVenta(ficha.bajas.some((baja) => baja.loteId))"
      boton="Anular la venta"
      :errores="anulacion.errores"
      :enviando="anulacion.enviando"
      @cerrar="anulacion.edicion.abierta = false"
      @guardar="anulacion.guardar"
    />
  </div>
  <p v-else-if="f.cargando.value" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <FichaNoEncontrada v-else titulo="Venta de ganado" :volver="volver" />
</template>
