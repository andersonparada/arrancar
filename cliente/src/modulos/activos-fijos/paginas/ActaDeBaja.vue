<script setup lang="ts">
import { Printer } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import DocumentosDeBaja from '../componentes/bajas/DocumentosDeBaja.vue';
import HojaDeActa from '../componentes/bajas/HojaDeActa.vue';
import ListaDeAvisosDeBaja from '../componentes/bajas/ListaDeAvisosDeBaja.vue';
import VentanaDeMotivo from '../componentes/comunes/VentanaDeMotivo.vue';
import { numeroDelActa, tituloDelActa } from '../composables/bajas/edicion-del-acta';
import { usarActaDeBaja } from '../composables/bajas/usar-acta-de-baja';
import { usarSesion } from '@/modulos/core/almacenes/sesion';

const props = defineProps<{ bajaId: string }>();

const { baja, cargando, documentos, anulacion, direccion, imprimir } = usarActaDeBaja(props.bajaId);
const { puede } = usarSesion();
const volver = () =>
  baja.value
    ? {
        texto: `Volver a ${baja.value.activo.codigo}`,
        ruta: { name: 'activos-fijos.activos.ficha', params: { activoId: baja.value.activo.id } },
      }
    : { texto: 'Volver a Activos fijos', ruta: { name: 'activos-fijos.activos' } };
</script>

<template>
  <div v-if="baja" class="space-y-4">
    <EncabezadoPagina
      :titulo="`${tituloDelActa(baja.acto.causa)} ${numeroDelActa(baja.anioDeNumero, baja.numero)}`"
      descripcion="Imprímala, fírmenla y guárdela con el expediente; suba aquí la foto del acta firmada."
      :volver="volver()"
      class="print:hidden"
    >
      <BotonBase :icono="Printer" @click="imprimir">Imprimir</BotonBase>
      <BotonBase
        v-if="baja.estado === 'vigente'"
        v-permiso="'activos-fijos.bajas.anular'"
        variante="secundario"
        @click="anulacion.pedir"
      >
        Anular baja
      </BotonBase>
    </EncabezadoPagina>
    <HojaDeActa :baja="baja" />
    <ListaDeAvisosDeBaja :avisos="baja.avisos" class="mx-auto max-w-3xl" />
    <DocumentosDeBaja
      v-model:tipo-de-acta="documentos.tipoDeActa.value"
      class="mx-auto max-w-3xl"
      :baja="baja"
      :puede-subir="puede('activos-fijos.bajas.crear')"
      :enviando="documentos.enviando.value"
      :error="documentos.error.value"
      :direccion-del-acta="direccion('acta')"
      :direccion-de-la-denuncia="direccion('denuncia')"
      @subir-acta="documentos.subir('acta', $event)"
      @subir-denuncia="documentos.subir('denuncia', $event)"
    />
    <VentanaDeMotivo
      v-model:motivo="anulacion.motivo.value"
      :abierta="anulacion.abierta.value"
      titulo="Anular baja"
      :texto="anulacion.texto.value"
      accion="Anular baja"
      :errores="anulacion.errores.value"
      :enviando="anulacion.enviando.value"
      @cerrar="anulacion.cerrar"
      @confirmar="anulacion.confirmar"
    />
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
  <FichaNoEncontrada v-else titulo="Acta" :volver="volver()" />
</template>
