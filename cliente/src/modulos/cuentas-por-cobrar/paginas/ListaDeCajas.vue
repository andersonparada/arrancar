<script setup lang="ts">
import { Inbox, Plus, UsersRound } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import VentanaDeAccesosACajas from '../componentes/cajas/VentanaDeAccesosACajas.vue';
import { ayudaSinCajas } from '../composables/cajas/ayuda-sin-cajas';
import { detallesDeCaja } from '../composables/cajas/detalles-de-caja';
import { usarAccesosACajas } from '../composables/cajas/usar-accesos-a-cajas';
import { usarListaDeCajas } from '../composables/cajas/usar-lista-de-cajas';
import { VENTANAS_CUENTAS_POR_COBRAR } from '../textos';

const ventana = VENTANAS_CUENTAS_POR_COBRAR.cajas;
const PERMISOS_DE_INTERCAMBIO = {
  importar: 'cuentas-por-cobrar.cajas.importar',
  exportar: 'cuentas-por-cobrar.cajas.exportar',
};
const router = useRouter();
const sesion = usarSesion();
const { registros, cargando, intercambio } = usarListaDeCajas();
const accesos = usarAccesosACajas();
const usuarioId = accesos.usuarioId;
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <AccionesDeIntercambio
        :permisos="PERMISOS_DE_INTERCAMBIO"
        @exportar="intercambio.exportar"
        @importar="intercambio.abrir"
      />
      <BotonBase
        v-permiso="'cuentas-por-cobrar.cajas.asignar'"
        variante="secundario"
        :icono="UsersRound"
        :cargando="accesos.cargando.value"
        @click="accesos.abrir"
      >
        Accesos
      </BotonBase>
      <BotonBase
        v-if="sesion.moduloActivo('bancos')"
        v-permiso="'cuentas-por-cobrar.cajas.crear'"
        :icono="Plus"
        @click="router.push({ name: 'cuentas-por-cobrar.cajas.nuevo' })"
      >
        {{ ventana.nuevo }}
      </BotonBase>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="!registros.length"
      :icono="Inbox"
      titulo="Todavía no hay cajas"
      :descripcion="ayudaSinCajas(sesion.moduloActivo('bancos'))"
    />
    <ul v-else class="grid grid-cols-1 gap-3 md:grid-cols-2">
      <li v-for="registro in registros" :key="registro.id">
        <TarjetaDeRegistro
          :titulo="registro.nombre"
          :detalles="detallesDeCaja(registro)"
          permiso="cuentas-por-cobrar.cajas.editar"
          :inactivo="!registro.activa"
          :insignia="registro.clase === 'directa' ? 'Venta directa' : undefined"
          :solo-lectura="registro.clase === 'directa'"
          :destino="{ name: 'cuentas-por-cobrar.cajas.ficha', params: { cajaId: registro.id } }"
        />
      </li>
    </ul>
    <VentanaDeAccesosACajas
      v-model:usuario-id="usuarioId"
      :abierta="accesos.abierta.value"
      :cargando="accesos.cargando.value"
      :enviando="accesos.enviando.value"
      :usuario="accesos.usuario.value"
      :opciones="accesos.opciones.value"
      :cajas="accesos.cajas.value"
      :seleccion="accesos.seleccion.value"
      :resumen="accesos.resumen.value"
      :es-propio="accesos.esPropio.value"
      @cerrar="accesos.cerrar"
      @alternar="accesos.alternar"
      @marcar="accesos.marcar"
      @guardar="accesos.guardar"
    />
    <VentanaDeImportacion
      :estado="intercambio.estado"
      titulo="Importar cajas"
      @elegir="intercambio.elegir"
      @plantilla="intercambio.bajarPlantilla"
      @importar="intercambio.importar"
      @cerrar="intercambio.cerrar"
    />
  </div>
</template>
