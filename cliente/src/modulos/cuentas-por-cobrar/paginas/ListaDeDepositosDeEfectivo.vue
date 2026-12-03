<script setup lang="ts">
import { Ban, Banknote, RefreshCw } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import VentanaDeMotivo from '../componentes/VentanaDeMotivo.vue';
import { detallesDelDeposito, marcaDelDeposito, tituloDelDeposito } from '../composables/depositos/lista-de-depositos';
import { usarDepositos } from '../composables/depositos/usar-depositos';
import { VENTANAS_DE_DEPOSITOS } from '../textos-de-depositos';

/** Los depósitos de efectivo: una tarjeta por depósito, con la acción de anularlo si se tiene el permiso. */
const lista = usarDepositos();
const anulacion = lista.anulacion;
const volver = { texto: 'Cobros', ruta: { name: 'cuentas-por-cobrar.cobros' } };
</script>

<template>
  <div>
    <EncabezadoPagina
      :titulo="VENTANAS_DE_DEPOSITOS.titulo"
      :descripcion="VENTANAS_DE_DEPOSITOS.descripcionDeLaLista"
      :volver="volver"
    />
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
    <p v-if="lista.cargando.value && lista.depositos.value.length === 0" class="text-sm text-tierra-500" role="status">
      Cargando…
    </p>
    <EstadoVacio
      v-else-if="lista.fallo.value && lista.depositos.value.length === 0"
      :icono="RefreshCw"
      titulo="No se pudo traer la lista"
      descripcion="Revise su conexión e inténtelo de nuevo."
    >
      <BotonBase variante="secundario" @click="lista.cargar">Reintentar</BotonBase>
    </EstadoVacio>
    <EstadoVacio
      v-else-if="lista.depositos.value.length === 0"
      :icono="Banknote"
      titulo="Todavía no hay depósitos de efectivo"
      descripcion="Se registran desde Cobros, con «Depositar efectivo», cuando el efectivo cobrado directo se lleva al banco."
    />
    <ul v-else class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      <li v-for="deposito in lista.depositos.value" :key="deposito.id">
        <TarjetaDeRegistro
          :titulo="tituloDelDeposito(deposito)"
          :detalles="detallesDelDeposito(deposito)"
          permiso="cuentas-por-cobrar.cobros.ver"
          :insignia="marcaDelDeposito(deposito)"
          sin-editar
          :class="{ 'opacity-80': deposito.estado !== 'vigente' }"
        >
          <template #acciones-extra>
            <BotonBase
              v-if="lista.puedeAnular.value && deposito.estado === 'vigente'"
              variante="fantasma"
              pequeno
              :icono="Ban"
              @click="lista.pedirAnular(deposito)"
            >
              Anular
            </BotonBase>
          </template>
        </TarjetaDeRegistro>
      </li>
    </ul>
  </div>
</template>
