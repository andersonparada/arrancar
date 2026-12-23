<script setup lang="ts">
import { HandCoins, Printer, RefreshCw } from 'lucide-vue-next';
import { RouterLink, useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import LineasDelCobro from '../componentes/cobros/LineasDelCobro.vue';
import { detallesDeLaFicha } from '../composables/cobros/ficha-de-cobro';
import { tituloDelCobro } from '../composables/cobros/lista-de-cobros';
import { usarFichaDeCobro } from '../composables/cobros/usar-ficha-de-cobro';
import { NOMBRES_DE_ESTADO, VENTANAS_DE_COBROS } from '../textos-de-cobros';

/** La ficha de un cobro: sus datos, lo que cubrió en cada factura y el recibo para imprimir. */
const props = defineProps<{ id: string }>();
const router = useRouter();
const { cobro, deposito, renglonDelDeposito, cargando, fallo, cargar } = usarFichaDeCobro(() => props.id);
const volver = { texto: VENTANAS_DE_COBROS.titulo, ruta: { name: 'cuentas-por-cobrar.cobros' } };
const verRecibo = () => router.push({ name: 'cuentas-por-cobrar.cobros.recibo', params: { id: props.id } });
</script>

<template>
  <div v-if="cobro" class="space-y-6">
    <EncabezadoPagina :titulo="tituloDelCobro(cobro)" :descripcion="cobro.clienteNombre" :volver="volver">
      <InsigniaBase v-if="cobro.estado !== 'vigente'" class="self-center" tono="rojo">
        {{ NOMBRES_DE_ESTADO[cobro.estado] }}
      </InsigniaBase>
      <InsigniaBase v-else-if="cobro.anticipo" class="self-center" tono="trigo">Anticipo</InsigniaBase>
      <BotonBase :icono="Printer" @click="verRecibo">Imprimir el recibo</BotonBase>
    </EncabezadoPagina>
    <DatosDelRegistro :detalles="[...detallesDeLaFicha(cobro), ...(renglonDelDeposito ? [renglonDelDeposito] : [])]" />
    <RouterLink
      v-if="cobro.forma === 'caja'"
      v-permiso="'cuentas-por-cobrar.pagos.recibir'"
      class="inline-block text-sm font-medium text-campo-700 underline dark:text-campo-300"
      :to="{ name: 'cuentas-por-cobrar.cobro-en-caja.recibos', params: { cobroId: cobro.id } }"
    >
      Ver los recibos del pago o anularlo
    </RouterLink>
    <RouterLink
      v-if="deposito"
      class="inline-block text-sm font-medium text-campo-700 underline dark:text-campo-300"
      :to="{ name: 'cuentas-por-cobrar.depositos-de-efectivo.ficha', params: { id: deposito.id } }"
    >
      Ver el depósito y sus recibos
    </RouterLink>
    <TarjetaBase class="space-y-5">
      <LineasDelCobro
        titulo="Facturas que cubrió con dinero"
        :lineas="cobro.aplicaciones"
        vacio="Este cobro no cubrió ninguna factura."
      />
      <LineasDelCobro
        titulo="Retenciones que descontó"
        :lineas="cobro.retenciones"
        vacio="Este cobro no descontó retenciones."
      />
    </TarjetaBase>
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <div v-else class="space-y-4">
    <EncabezadoPagina titulo="Cobro" :volver="volver" />
    <EstadoVacio
      v-if="fallo"
      :icono="RefreshCw"
      titulo="No se pudo traer el cobro"
      descripcion="Revise su conexión e inténtelo de nuevo."
    >
      <BotonBase variante="secundario" @click="cargar">Reintentar</BotonBase>
    </EstadoVacio>
    <EstadoVacio
      v-else
      :icono="HandCoins"
      titulo="No se encontró este cobro"
      descripcion="Puede que el enlace no corresponda a un cobro o que usted no tenga permiso para verlo. Vuelva a la lista de cobros."
    />
  </div>
</template>
