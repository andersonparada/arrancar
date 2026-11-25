<script setup lang="ts">
import { computed } from 'vue';
import { ArrowLeftRight, Inbox } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import VentanaDeMotivo from '../componentes/VentanaDeMotivo.vue';
import FiltrosDeMovimientos from '../componentes/movimientos/FiltrosDeMovimientos.vue';
import TarjetaDeTransferencia from '../componentes/transferencias/TarjetaDeTransferencia.vue';
import VentanaDeTransferencia from '../componentes/transferencias/VentanaDeTransferencia.vue';
import { usarReferenciasDeCuenta } from '../composables/cuentas-bancarias/referencias-de-cuenta';
import { usarBajasDeTransferencia } from '../composables/transferencias/usar-bajas-de-transferencia';
import { usarListaDeTransferencias } from '../composables/transferencias/usar-lista-de-transferencias';
import { usarReferenciasDeTransferencia } from '../composables/transferencias/referencias-de-transferencia';
import { usarFormularioDeTransferencia } from '../composables/transferencias/usar-formulario-de-transferencia';
import { VENTANAS_BANCOS } from '../textos';

const ventana = VENTANAS_BANCOS.transferencias;
const { registros, cargando, filtros, cargar } = usarListaDeTransferencias();
const { filtroDeCuenta: opcionesDeCuenta, cuentasBancarias } = usarReferenciasDeCuenta();
const { edicion, enviando, errores, nueva, guardar, requerida, solicitar } = usarFormularioDeTransferencia(cargar);
const origenElegido = computed(() => edicion.value.cuentaOrigenId);
const referencias = usarReferenciasDeTransferencia(cuentasBancarias, origenElegido);
const { anulacion, eliminacion } = usarBajasDeTransferencia(cargar);
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase v-permiso="'bancos.transferencias.crear'" :icono="ArrowLeftRight" @click="nueva()">
        Nueva transferencia
      </BotonBase>
    </EncabezadoPagina>

    <FiltrosDeMovimientos v-model="filtros" :opciones-de-cuenta="opcionesDeCuenta" />

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio v-else-if="!registros.length" :icono="Inbox" titulo="Todavía no hay transferencias" />
    <ul v-else class="grid grid-cols-1 gap-3 md:grid-cols-2">
      <li v-for="registro in registros" :key="registro.id" :class="registro.anuladaEn ? 'opacity-60' : ''">
        <TarjetaDeTransferencia
          :registro="registro"
          @anular="anulacion.abrir(registro)"
          @eliminar="eliminacion.abrir(registro)"
        />
      </li>
    </ul>

    <VentanaDeTransferencia
      v-model="edicion"
      :referencias="referencias"
      :aprobacion="requerida"
      :errores="errores"
      :enviando="enviando"
      @cerrar="edicion.abierta = false"
      @guardar="guardar"
      @solicitar="solicitar"
    />
    <VentanaDeMotivo
      v-model:motivo="anulacion.motivo"
      v-model:fecha="anulacion.fecha"
      con-fecha
      :abierta="!!anulacion.registro"
      titulo="Anular transferencia"
      texto="Se crearán los dos movimientos inversos, uno en cada cuenta; nada se borra."
      :errores="anulacion.errores"
      :enviando="anulacion.enviando"
      @cerrar="anulacion.cerrar"
      @confirmar="anulacion.confirmar"
    />
    <VentanaDeMotivo
      v-model:motivo="eliminacion.motivo"
      :abierta="!!eliminacion.registro"
      titulo="Eliminar transferencia"
      accion="Eliminar"
      texto="¿Eliminar esta transferencia? Se borran de verdad ella y sus dos notas, y queda en la auditoría."
      :errores="eliminacion.errores"
      :enviando="eliminacion.enviando"
      @cerrar="eliminacion.cerrar"
      @confirmar="eliminacion.confirmar"
    />
  </div>
</template>
