<script setup lang="ts">
import { HandCoins, RefreshCw } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AvisosDelCobro from '../componentes/cobros/AvisosDelCobro.vue';
import BotonesDeLaFicha from '../componentes/cobros/BotonesDeLaFicha.vue';
import EnlacesDelRecibo from '../componentes/cobros/EnlacesDelRecibo.vue';
import LineasDeLaFicha from '../componentes/cobros/LineasDeLaFicha.vue';
import NotasDeLaFicha from '../componentes/cobros/NotasDeLaFicha.vue';
import VentanaDeRechazoDeLaFicha from '../componentes/cobros/VentanaDeRechazoDeLaFicha.vue';
import VentanasDelCobro from '../componentes/saldos/VentanasDelCobro.vue';
import { usarAccionesDelCobro } from '../composables/saldos/usar-acciones-del-cobro';
import { detallesConElDeposito } from '../composables/cobros/ficha-de-cobro';
import { tituloDelCobro } from '../composables/cobros/lista-de-cobros';
import { usarFichaDeCobro } from '../composables/cobros/usar-ficha-de-cobro';
import { usarRechazoDeCheque } from '../composables/cobros/usar-rechazo-de-cheque';
import { VENTANAS_DE_COBROS } from '../textos-de-cobros';

/** La ficha de un cobro: sus datos, lo que cubrió en cada factura y el recibo para imprimir. */
const props = defineProps<{ id: string }>();
const router = useRouter();
const conBancos = usarSesion().moduloActivo('bancos');
const { cobro, deposito, renglonDelDeposito, cargando, fallo, cargar } = usarFichaDeCobro(() => props.id);
const rechazo = usarRechazoDeCheque(cobro);
const acciones = usarAccionesDelCobro(() => cobro.value, cargar);
const { permisos } = acciones;
const volver = { texto: VENTANAS_DE_COBROS.titulo, ruta: { name: 'cuentas-por-cobrar.cobros' } };
const verRecibo = () => router.push({ name: 'cuentas-por-cobrar.cobros.recibo', params: { id: props.id } });
</script>

<template>
  <div v-if="cobro" class="space-y-6">
    <EncabezadoPagina :titulo="tituloDelCobro(cobro)" :descripcion="cobro.clienteNombre" :volver="volver">
      <BotonesDeLaFicha :cobro="cobro" :rechazo="rechazo" :acciones="acciones" @recibo="verRecibo" />
    </EncabezadoPagina>
    <AvisosDelCobro :avisos="rechazo.avisos.value" titulo="Después del rechazo" />
    <AvisosDelCobro :avisos="acciones.retencion.avisos.value" titulo="Después de quitar la retención" />
    <VentanaDeRechazoDeLaFicha :rechazo="rechazo" />
    <DatosDelRegistro :detalles="detallesConElDeposito(cobro, conBancos, renglonDelDeposito)" />
    <EnlacesDelRecibo :cobro="cobro" />
    <NotasDeLaFicha :cobro="cobro" :deposito="deposito" :puede-anular="permisos.anularCobro.value" />
    <LineasDeLaFicha :cobro="cobro" :acciones="acciones" />
    <VentanasDelCobro :acciones="acciones" :cobro="cobro" />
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
