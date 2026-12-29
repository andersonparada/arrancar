<script setup lang="ts">
import { Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { detallesDeFormaConCertificador } from '../../composables/formas/detalles-de-forma-con-certificador';
import { usarFormasConCertificador } from '../../composables/formas/usar-formas-con-certificador';
import VentanaDeFormaConCertificador from './VentanaDeFormaConCertificador.vue';

/** Las formas con las que la venta pide su factura electrónica. */
const { registros, cargando, fallo, referencias, cajasParaElegir, usuariosParaElegir, ...ventana } =
  usarFormasConCertificador();
const { edicion, enviando, errores, abrir, guardar, eliminar } = ventana;
</script>

<template>
  <section aria-labelledby="formas-fel" class="mt-8 space-y-3">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="min-w-0">
        <h2 id="formas-fel" class="text-lg font-semibold">Con factura electrónica</h2>
        <p class="text-sm text-tierra-600 dark:text-tierra-300">
          La venta hecha con una de estas formas pide su factura al certificador.
        </p>
      </div>
      <BotonBase v-permiso="'cuentas-por-cobrar.formas.crear'" variante="secundario" :icono="Plus" @click="abrir()">
        Nueva forma con factura
      </BotonBase>
    </div>
    <p v-if="cargando && !registros.length" role="status" class="text-sm text-tierra-500">Cargando…</p>
    <p v-else-if="fallo" role="alert" class="text-sm text-red-700 dark:text-red-400">No se pudieron leer.</p>
    <p v-else-if="!registros.length" class="rounded-xl bg-tierra-100 p-3 text-sm dark:bg-tierra-800">
      Todavía no hay ninguna: sin una, el mostrador solo vende con comprobante de control.
    </p>
    <ul v-else class="grid gap-3 md:grid-cols-2">
      <li v-for="registro in registros" :key="registro.id">
        <TarjetaDeRegistro
          :titulo="registro.nombre"
          :detalles="detallesDeFormaConCertificador(registro, referencias)"
          permiso="cuentas-por-cobrar.formas.editar"
          permiso-eliminar="cuentas-por-cobrar.formas.eliminar"
          eliminable
          :inactivo="!registro.activa"
          @editar="abrir(registro)"
          @eliminar="eliminar(registro)"
        />
      </li>
    </ul>
    <VentanaDeFormaConCertificador
      v-model="edicion"
      :errores="errores"
      :enviando="enviando"
      :referencias="referencias"
      :cajas="cajasParaElegir"
      :usuarios="usuariosParaElegir"
      @cerrar="edicion.abierta = false"
      @guardar="guardar"
    />
  </section>
</template>
