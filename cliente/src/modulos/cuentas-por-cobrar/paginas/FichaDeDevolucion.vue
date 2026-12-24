<script setup lang="ts">
import { Ban } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import PapelesDeDevolucion from '../componentes/saldos/PapelesDeDevolucion.vue';
import VentanaDeMotivo from '../componentes/VentanaDeMotivo.vue';
import {
  detallesDeLaDevolucion,
  resumenDeAnularDevolucion,
  tituloDeDevolucion,
} from '../composables/saldos/lista-de-devoluciones';
import { usarFichaDeDevolucion } from '../composables/saldos/usar-devoluciones';
import { VENTANAS_DE_SALDOS } from '../textos-de-saldos';

/** Una devolución: sus datos, de qué saldos salió y anularla. */
const props = defineProps<{ id: string }>();
const { datos: devolucion, cargando, cargar, fallo, anular, permisos } = usarFichaDeDevolucion(() => props.id);
const volver = { texto: VENTANAS_DE_SALDOS.devoluciones, ruta: { name: 'cuentas-por-cobrar.devoluciones' } };
</script>

<template>
  <div v-if="devolucion" class="space-y-6">
    <EncabezadoPagina
      class="print:hidden"
      :titulo="tituloDeDevolucion(devolucion)"
      :descripcion="devolucion.clienteNombre"
      :volver="volver"
    >
      <BotonBase
        v-if="permisos.anularDevolucion.value && devolucion.estado === 'vigente'"
        variante="peligro"
        :icono="Ban"
        @click="anular.abrir()"
      >
        Anular devolución
      </BotonBase>
    </EncabezadoPagina>
    <DatosDelRegistro class="print:hidden" :detalles="detallesDeLaDevolucion(devolucion)" />
    <TarjetaBase class="space-y-2 print:hidden">
      <h2 class="font-semibold">De qué saldo salió</h2>
      <ul class="divide-y divide-tierra-200 text-sm dark:divide-tierra-700">
        <li v-for="origen in devolucion.origenes" :key="origen.referencia" class="flex justify-between gap-3 py-2">
          <span class="min-w-0 break-words">{{ origen.referencia }}</span>
          <strong>{{ formatearMonto(origen.monto) }}</strong>
        </li>
      </ul>
    </TarjetaBase>
    <PapelesDeDevolucion
      :key="devolucion.id"
      :devolucion="devolucion"
      :puede-marcar="permisos.devolver.value"
      :al-cambiar="cargar"
    />
    <VentanaDeMotivo
      v-model="anular.edicion.value"
      :abierta="anular.abierta.value"
      titulo="Anular la devolución"
      :resumen="resumenDeAnularDevolucion(devolucion)"
      texto-del-boton="Anular devolución"
      :enviando="anular.enviando.value"
      :errores="anular.errores.value"
      @cerrar="anular.cerrar"
      @guardar="anular.guardar"
    />
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <p v-else class="text-sm text-red-700 dark:text-red-400" role="alert">
    {{ fallo ? 'No se pudo traer la devolución. Vuelva a la lista e intente de nuevo.' : 'No se encontró.' }}
  </p>
</template>
