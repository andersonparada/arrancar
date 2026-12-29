<script setup lang="ts">
import { FileCheck2, GitCompare, RefreshCw } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { AYUDA_FACTURACION_FEL, BANDEJA_VACIA } from '../ayuda';
import PorRevisarConLaSat from '../componentes/PorRevisarConLaSat.vue';
import { usarAceptacion } from '../composables/usar-aceptacion';
import ListaDeSolicitudes from '../componentes/ListaDeSolicitudes.vue';
import VentanaDeRegistroEnSuMes from '../componentes/VentanaDeRegistroEnSuMes.vue';
import { usarRegistroEnSuMes } from '../composables/usar-registro-en-su-mes';
import VentanaDeSolicitud from '../componentes/VentanaDeSolicitud.vue';
import type { BotonDeSolicitud } from '../composables/estado-de-solicitud';
import { usarBandeja } from '../composables/usar-bandeja';
import { usarSolicitud } from '../composables/usar-solicitud';
import type { RespuestaDeLaSat, Solicitud } from '../servicios/solicitudes.api';
import { VENTANAS_FACTURACION_FEL } from '../textos';

const ventana = VENTANAS_FACTURACION_FEL.porCertificar;
const sesion = usarSesion();
const bandeja = usarBandeja();
const { solicitudes, hayMasTerminadas, grupos, cargando, fallo, cargar, reintentar, reintentando } = bandeja;
const solicitud = usarSolicitud(cargar);
const { abierta, edicion, errores, enviando, abrir, cerrar, elegir } = solicitud;

const registro = usarRegistroEnSuMes(cargar);
const sat = usarAceptacion(cargar);

async function marcar(respuesta: RespuestaDeLaSat): Promise<void> {
  if (abierta.value && (await sat.marcar(abierta.value.id, respuesta))) cerrar();
}

function hacer(solicitud: Solicitud, accion: BotonDeSolicitud['accion']): void {
  if (accion === 'registrar') registro.abrir(solicitud);
  else if (accion === 'reintentar') void reintentar(solicitud);
  else void abrir(solicitud);
}
</script>

<template>
  <div>
    <EncabezadoPagina
      :titulo="ventana.titulo"
      :descripcion="ventana.descripcion"
      :ayuda="AYUDA_FACTURACION_FEL.porCertificar"
    >
      <BotonBase
        v-permiso="'facturacion-fel.solicitudes.resolver'"
        :icono="GitCompare"
        :cargando="sat.enviando.value"
        @click="sat.cruzar"
      >
        Cruzar con la SAT
      </BotonBase>
      <BotonBase variante="secundario" :icono="RefreshCw" @click="cargar">Actualizar</BotonBase>
    </EncabezadoPagina>

    <PorRevisarConLaSat v-if="sat.cruce.value?.porRevisar.length" :por-revisar="sat.cruce.value.porRevisar" />
    <p v-if="cargando && !solicitudes.length" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio v-else-if="!solicitudes.length && !fallo" :icono="FileCheck2" v-bind="BANDEJA_VACIA" />
    <ListaDeSolicitudes
      v-else
      :grupos="grupos"
      :puede="sesion.puede"
      :reintentando="reintentando"
      :hay-mas-terminadas="hayMasTerminadas"
      @accion="hacer"
    />

    <VentanaDeRegistroEnSuMes
      v-model="registro.motivo.value"
      :abierta="!!registro.solicitud.value"
      :error="registro.errores.value.motivo"
      :enviando="registro.enviando.value"
      @cerrar="registro.cerrar"
      @guardar="registro.guardar"
    />
    <VentanaDeSolicitud
      v-model="edicion"
      :solicitud="abierta"
      :puede-resolver="sesion.puede('facturacion-fel.solicitudes.resolver')"
      :errores="errores"
      :enviando="enviando"
      @cerrar="cerrar"
      @elegir="elegir"
      @subir="solicitud.subirXml"
      @reenviar="solicitud.reenviar"
      @confirmar="solicitud.confirmarAnulacion"
      @constancia="solicitud.bajarConstancia"
      @marcar="marcar"
    />
  </div>
</template>
