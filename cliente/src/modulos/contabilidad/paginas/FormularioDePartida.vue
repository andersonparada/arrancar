<script setup lang="ts">
import { TriangleAlert } from 'lucide-vue-next';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import CamposDePartida from '../componentes/CamposDePartida.vue';
import EditorDeLineas from '../componentes/EditorDeLineas.vue';
import ResumenDeCuadre from '../componentes/ResumenDeCuadre.vue';
import { erroresDeLineas } from '../composables/opciones-de-partida';
import { usarFormularioDePartida } from '../composables/usar-formulario-de-partida';
import { VENTANAS_CONTABILIDAD } from '../textos';

/** Partida nueva o edición de un borrador (con `partidaId`). */
const props = defineProps<{ partidaId?: string }>();
const sesion = usarSesion();
const p = usarFormularioDePartida(props.partidaId ?? null);
const titulo = props.partidaId ? VENTANAS_CONTABILIDAD.partidas.editar : VENTANAS_CONTABILIDAD.partidas.nueva;
const aprobacion = sesion.config('contabilidad.partidas.requieren_aprobacion', false);
const volver = props.partidaId
  ? {
      texto: 'Volver a la partida',
      ruta: { name: 'contabilidad.partidas.ficha', params: { partidaId: props.partidaId } },
    }
  : { texto: 'Volver a las partidas', ruta: { name: 'contabilidad.partidas' } };
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="titulo" :volver="volver" />
    <EstadoVacio
      v-if="p.fallo.value"
      :icono="TriangleAlert"
      titulo="No se pudo traer la partida"
      descripcion="Revise su conexión e intente de nuevo desde la lista."
    />
    <p v-else-if="p.cargando.value" role="status" class="text-sm text-tierra-600">Cargando…</p>
    <form v-else class="space-y-4" @submit.prevent="p.guardar('borrador')">
      <TarjetaBase><CamposDePartida v-model="p.formulario.value" :errores="p.errores.value" /></TarjetaBase>
      <EstadoVacio
        v-if="p.estadoDeCuentas.value !== 'listas'"
        :icono="TriangleAlert"
        :titulo="p.avisoDeCuentas.value.titulo"
        :descripcion="p.avisoDeCuentas.value.descripcion"
      >
        <BotonBase v-if="p.estadoDeCuentas.value === 'fallo'" variante="secundario" @click="p.reintentarCuentas">
          Reintentar
        </BotonBase>
      </EstadoVacio>
      <TarjetaBase v-else>
        <EditorDeLineas
          v-model="p.formulario.value.lineas"
          :cuentas="p.opcionesDeCuenta.value"
          :terceros="p.opcionesDeTercero.value"
          :con-terceros="p.puedeElegirTerceros"
          :pide-tercero="p.pideTercero"
          :centros="p.opcionesDeCentro.value"
          :con-centros="p.puedeElegirCentros"
          :pide-centro="p.pideCentroDeCosto"
          :errores="erroresDeLineas(p.errores.value, p.formulario.value.lineas)"
          @agregar="p.agregarLinea"
          @quitar="p.quitarLinea"
        />
      </TarjetaBase>
      <p class="text-xs text-tierra-600 dark:text-tierra-300">
        Una retención judicial (embargo) no se cancela con una partida manual: se cancela desde su pago.
      </p>
      <ResumenDeCuadre :totales="p.totales.value" />
      <div class="flex flex-wrap justify-end gap-2">
        <BotonBase tipo="submit" variante="secundario" :cargando="p.enviando.value">Guardar borrador</BotonBase>
        <BotonBase
          v-if="aprobacion && sesion.puede('contabilidad.partidas.crear')"
          :deshabilitado="!p.cuadrada.value || p.enviando.value"
          @click="p.guardar('enviar')"
        >
          Guardar y enviar a aprobar
        </BotonBase>
        <BotonBase
          v-else-if="!aprobacion && sesion.puede('contabilidad.partidas.contabilizar')"
          :deshabilitado="!p.cuadrada.value || p.enviando.value"
          @click="p.guardar('contabilizar')"
        >
          Guardar y contabilizar
        </BotonBase>
      </div>
    </form>
  </div>
</template>
