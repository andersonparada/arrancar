<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import AccionesDeLaOrden from '../componentes/ordenes/AccionesDeLaOrden.vue';
import RecepcionesDeLaOrdenDeCompra from '../componentes/recepciones/SeccionDeRecepciones.vue';
import SeccionDeFacturas from '../componentes/facturas/SeccionDeFacturas.vue';
import LineasDeLaFicha from '../componentes/ordenes/LineasDeLaFicha.vue';
import VentanaDeEnvio from '../componentes/ordenes/VentanaDeEnvio.vue';
import VentanaDeMotivo from '../componentes/ordenes/VentanaDeMotivo.vue';
import { detallesDeLaFicha, numeroDeOrden } from '../composables/ordenes/detalles-de-orden';
import { usarFichaDeOrden } from '../composables/ordenes/usar-ficha-de-orden';
import { usarPdfDeOrden } from '../composables/ordenes/usar-envio-de-orden';
import { VENTANAS_COMPRAS } from '../textos';

const props = defineProps<{ ordenId: string }>();
const router = useRouter();
const sesion = usarSesion();
const ficha = usarFichaDeOrden(props.ordenId);
const { orden, cargando, cargar, avisosDePresupuesto, enviarOrden, eliminar } = ficha;
const { pidiendo, confirmarMotivo, enviando, errores } = ficha;
const { verPdf } = usarPdfDeOrden(props.ordenId);
const compartiendo = ref(useRoute().query.compartir === '1' && sesion.puede('compras.ordenes.enviar'));
const volver = computed(() => ({ texto: VENTANAS_COMPRAS.ordenes.titulo, ruta: { name: 'compras.ordenes' } }));
const corregir = () => router.push({ name: 'compras.ordenes.editar', params: { ordenId: props.ordenId } });
const copiar = () => router.push({ name: 'compras.ordenes.nueva', query: { copiarDe: props.ordenId } });
const recibir = () => router.push({ name: 'compras.ordenes.recibir', params: { ordenId: props.ordenId } });
const enviar = async () => (compartiendo.value = await enviarOrden());
</script>

<template>
  <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
  <div v-else-if="orden" class="mx-auto flex max-w-3xl flex-col gap-4">
    <EncabezadoPagina :titulo="orden.proveedorNombre" :descripcion="numeroDeOrden(orden)" :volver="volver" />
    <AccionesDeLaOrden
      :acciones="orden.acciones"
      @enviar="enviar"
      @compartir="compartiendo = true"
      @recibir="recibir"
      @pdf="verPdf"
      @corregir="corregir"
      @copiar="copiar"
      @cerrar="pidiendo = { accion: 'cerrar' }"
      @anular="pidiendo = { accion: 'anular' }"
      @eliminar="eliminar"
    />
    <ul v-if="avisosDePresupuesto.length" class="space-y-1 text-sm font-medium" role="status">
      <li v-for="aviso in avisosDePresupuesto" :key="aviso">{{ aviso }}</li>
    </ul>
    <DatosDelRegistro :detalles="detallesDeLaFicha(orden)" />
    <LineasDeLaFicha
      :lineas="orden.lineas"
      :moneda="orden.moneda"
      :se-puede-cerrar="orden.acciones.cerrar && sesion.puede('compras.ordenes.cerrar')"
      @cerrar="(linea) => (pidiendo = { accion: 'cerrarLinea', linea })"
    />
    <RecepcionesDeLaOrdenDeCompra :orden-id="ordenId" @cambio="cargar" />
    <SeccionDeFacturas
      :orden-id="ordenId"
      :moneda="orden.moneda"
      :se-puede-ligar="orden.estado === 'vigente' || orden.estado === 'cerrada'"
      @cambio="cargar"
    />
    <VentanaDeEnvio
      :abierta="compartiendo && orden.acciones.compartir"
      :orden-id="ordenId"
      :puede-correo="sesion.puede('compras.ordenes.ver-precios')"
      @cerrar="compartiendo = false"
    />
    <VentanaDeMotivo
      :pedido="pidiendo"
      :enviando="enviando"
      :error="errores.motivo"
      @guardar="confirmarMotivo"
      @cerrar="pidiendo = null"
    />
  </div>
</template>
