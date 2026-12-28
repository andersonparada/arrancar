<script setup lang="ts">
import { Inbox, Plus, UserRoundCog } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import VentanaDeImportacion from '@/modulos/core/componentes/intercambio/VentanaDeImportacion.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import VentanaDeAccesosAGrupos from '../componentes/grupos-de-pago/VentanaDeAccesosAGrupos.vue';
import VentanaDeGrupoDePago from '../componentes/grupos-de-pago/VentanaDeGrupoDePago.vue';
import { detallesDeGrupoDePago } from '../composables/grupos-de-pago/detalles-de-grupo-de-pago';
import { usarAccesosAGrupos } from '../composables/grupos-de-pago/usar-accesos-a-grupos';
import { usarGruposDePago } from '../composables/grupos-de-pago/usar-grupos-de-pago';
import { VENTANAS_PLANILLA } from '../textos';

const ventana = VENTANAS_PLANILLA.gruposDePago;
const PERMISOS_DE_INTERCAMBIO = {
  importar: 'planilla.grupos-de-pago.importar',
  exportar: 'planilla.grupos-de-pago.exportar',
};
const lista = usarGruposDePago();
const { registros, cargando, intercambio, edicion, enviando, errores, abrir, guardar } = lista;
const accesos = usarAccesosAGrupos();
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
        v-permiso="'planilla.grupos-de-pago.asignar'"
        variante="secundario"
        :icono="UserRoundCog"
        @click="accesos.abrir"
      >
        Accesos
      </BotonBase>
      <BotonBase v-permiso="'planilla.grupos-de-pago.crear'" :icono="Plus" @click="abrir()">{{
        ventana.nuevo
      }}</BotonBase>
    </EncabezadoPagina>

    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!registros.length"
      :icono="Inbox"
      titulo="Todavía no hay grupos de pago"
      descripcion="Un grupo de pago junta a quienes se pagan con la misma periodicidad (semanal, quincenal, mensual). Cree el primero con «Nuevo grupo de pago»: lo necesita para dar de alta trabajadores."
    />
    <ul v-else class="grid gap-3 md:grid-cols-2">
      <li v-for="registro in registros" :key="registro.id">
        <TarjetaDeRegistro
          :titulo="String(registro.codigo)"
          :detalles="detallesDeGrupoDePago(registro, lista.nombresDeLocalidades.value, lista.diasDeLaSemana)"
          permiso="planilla.grupos-de-pago.editar"
          permiso-eliminar="planilla.grupos-de-pago.eliminar"
          eliminable
          :inactivo="!registro.activo"
          @editar="abrir(registro)"
          @eliminar="lista.eliminar(registro)"
        />
      </li>
    </ul>

    <VentanaDeGrupoDePago
      v-model="edicion"
      :errores="errores"
      :enviando="enviando"
      :localidades="lista.localidades.value"
      :puede-elegir-localidad="lista.puedeVerLocalidades"
      :dias-de-la-semana="lista.diasDeLaSemana"
      @cerrar="edicion.abierta = false"
      @guardar="guardar"
    />
    <VentanaDeAccesosAGrupos
      v-model:usuario-id="usuarioId"
      :abierta="accesos.abierta.value"
      :cargando="accesos.cargando.value"
      :enviando="accesos.enviando.value"
      :usuario="accesos.usuario.value"
      :opciones="accesos.opciones.value"
      :grupos="accesos.grupos.value"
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
      titulo="Importar grupos de pago"
      @elegir="intercambio.elegir"
      @plantilla="intercambio.bajarPlantilla"
      @importar="intercambio.importar"
      @cerrar="intercambio.cerrar"
    />
  </div>
</template>
