<script setup lang="ts">
import { onUnmounted, watch } from 'vue';
import { useRouter } from 'vue-router';
import { Ban, Banknote, Pencil, RefreshCw } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import AvisosDelCobro from '../componentes/cobros/AvisosDelCobro.vue';
import CorreccionDeDeposito from '../componentes/depositos/CorreccionDeDeposito.vue';
import RecibosDelDeposito from '../componentes/depositos/RecibosDelDeposito.vue';
import VentanaDeMotivo from '../componentes/VentanaDeMotivo.vue';
import { avisosDelDeposito, olvidarAvisos } from '../composables/depositos/avisos-del-deposito';
import { detallesDeLaFichaDeDeposito } from '../composables/depositos/ficha-de-deposito';
import { tituloDelDeposito } from '../composables/depositos/lista-de-depositos';
import { usarCorreccionDeDeposito } from '../composables/depositos/usar-correccion-de-deposito';
import { usarFichaDeDeposito } from '../composables/depositos/usar-ficha-de-deposito';
import { VENTANAS_DE_DEPOSITOS } from '../textos-de-depositos';

/** La ficha de un depósito de efectivo: a qué cuenta fue el dinero, los recibos que cubrió y su anulación. */
const props = defineProps<{ id: string }>();
const { deposito, cargando, fallo, cargar, anulacion, puedeAnular } = usarFichaDeDeposito(() => props.id);
const enrutador = useRouter();
const correccion = usarCorreccionDeDeposito(
  () => deposito.value,
  // El corregido es otro depósito: se abre su ficha.
  ({ id }) => enrutador.replace({ name: 'cuentas-por-cobrar.depositos-de-efectivo.ficha', params: { id } }),
);
// El corregido se ve en esta misma ficha: al cambiar el id se vuelve a traer.
watch(() => props.id, cargar);
onUnmounted(() => olvidarAvisos(props.id));
const volver = { texto: VENTANAS_DE_DEPOSITOS.titulo, ruta: { name: 'cuentas-por-cobrar.depositos-de-efectivo' } };
</script>

<template>
  <div v-if="deposito" class="space-y-6">
    <EncabezadoPagina
      :titulo="tituloDelDeposito(deposito)"
      :descripcion="deposito.cuentaBancariaNombre"
      :volver="volver"
    >
      <InsigniaBase v-if="deposito.estado !== 'vigente'" class="self-center" tono="rojo">Anulado</InsigniaBase>
      <BotonBase v-if="correccion.disponible.value" variante="secundario" :icono="Pencil" @click="correccion.abrir">
        Corregir depósito
      </BotonBase>
      <BotonBase v-if="puedeAnular" variante="secundario" :icono="Ban" @click="anulacion.abrir">Anular</BotonBase>
    </EncabezadoPagina>
    <AvisosDelCobro :avisos="avisosDelDeposito(props.id)" />
    <VentanaDeMotivo
      v-model="anulacion.edicion.value"
      :abierta="anulacion.abierta.value"
      :titulo="VENTANAS_DE_DEPOSITOS.anular"
      :resumen="VENTANAS_DE_DEPOSITOS.resumenDeAnular"
      texto-del-boton="Anular depósito"
      :enviando="anulacion.enviando.value"
      :errores="anulacion.errores.value"
      @cerrar="anulacion.cerrar"
      @guardar="anulacion.guardar"
    />
    <CorreccionDeDeposito :correccion="correccion" />
    <DatosDelRegistro :detalles="detallesDeLaFichaDeDeposito(deposito)" />
    <TarjetaBase><RecibosDelDeposito :recibos="deposito.recibos" /></TarjetaBase>
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <div v-else class="space-y-4">
    <EncabezadoPagina :titulo="VENTANAS_DE_DEPOSITOS.ficha" :volver="volver" />
    <EstadoVacio
      v-if="fallo"
      :icono="RefreshCw"
      titulo="No se pudo traer el depósito"
      descripcion="Revise su conexión e inténtelo de nuevo."
    >
      <BotonBase variante="secundario" @click="cargar">Reintentar</BotonBase>
    </EstadoVacio>
    <EstadoVacio
      v-else
      :icono="Banknote"
      titulo="No se encontró este depósito"
      descripcion="Puede que el enlace no corresponda a un depósito o que usted no tenga permiso para verlo."
    />
  </div>
</template>
