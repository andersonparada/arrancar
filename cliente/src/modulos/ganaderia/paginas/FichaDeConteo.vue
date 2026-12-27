<script setup lang="ts">
import { reactive } from 'vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import AccionesDelConteo from '../componentes/conteos/AccionesDelConteo.vue';
import DiferenciasDeLotes from '../componentes/conteos/DiferenciasDeLotes.vue';
import FaltantesDelConteo from '../componentes/conteos/FaltantesDelConteo.vue';
import FilasDeLoContado from '../componentes/conteos/FilasDeLoContado.vue';
import ResultadoDelConteo from '../componentes/conteos/ResultadoDelConteo.vue';
import VentanaDeFaltante from '../componentes/conteos/VentanaDeFaltante.vue';
import VentanaDeAvisos from '../componentes/salidas/VentanaDeAvisos.vue';
import VentanaDeAnulacion from '../componentes/salidas/VentanaDeAnulacion.vue';
import { opcionesDePotreros } from '../composables/animales/opciones-de-animal';
import { usarLotesPorCabezas } from '../composables/cabezas/usar-lotes-por-cabezas';
import { usarCatalogos } from '../composables/catalogos/usar-catalogos';
import { detallesDeConteo, tituloDeConteo } from '../composables/conteos/textos-de-conteos';
import { usarFichaDeConteo } from '../composables/conteos/usar-ficha-de-conteo';
import { VENTANAS_GANADERIA } from '../textos';

/** La ficha de un conteo: lo contado (se escribe mientras está abierto), el cierre contra el sistema y los faltantes. */
const props = defineProps<{ conteoId: string }>();
const f = usarFichaDeConteo(props.conteoId);
const { ficha } = f;
const lineas = reactive(f.lineas);
const anulacion = reactive(f.anulacion);
const faltantes = reactive(f.faltantes);
const catalogos = usarCatalogos(['ganaderia.conteos.crear']);
const { lotes: deLotes } = usarLotesPorCabezas();
const volver = { texto: `Volver a ${VENTANAS_GANADERIA.conteos.titulo}`, ruta: { name: 'ganaderia.conteos' } };
</script>

<template>
  <div v-if="ficha" class="space-y-4">
    <EncabezadoPagina :titulo="tituloDeConteo(ficha)" :volver="volver">
      <AccionesDelConteo
        :estado="ficha.estado"
        :falta="f.paraCerrar.value"
        :cerrando="f.cierre.cerrando.value"
        @contar="$router.push({ name: 'ganaderia.conteos.manga', params: { conteoId: ficha.id } })"
        @cerrar="f.cierre.cerrar"
        @anular="anulacion.abrir(ficha)"
      />
    </EncabezadoPagina>

    <DatosDelRegistro :detalles="detallesDeConteo(ficha)" />
    <p
      v-if="ficha.estado === 'abierto' && (lineas.sinGuardar || !ficha.lineas.length)"
      class="text-sm text-tierra-600 dark:text-tierra-300"
      role="status"
    >
      {{
        lineas.sinGuardar
          ? 'Guarde lo contado para poder cerrar el conteo.'
          : 'Escriba lo contado por categoría para poder cerrar el conteo.'
      }}
    </p>
    <FilasDeLoContado
      v-if="ficha.estado === 'abierto'"
      v-model="lineas.edicion"
      :potreros="opcionesDePotreros(catalogos.potreros.value, ficha.localidadId)"
      :especies="lineas.especies"
      :errores="{ ...lineas.erroresDeFilas, ...lineas.errores }"
      :total="lineas.total"
      :sin-guardar="lineas.sinGuardar"
      :enviando="lineas.enviando"
      :lotes="deLotes.filter((lote) => lote.localidadId === ficha?.localidadId)"
      @agregar="lineas.agregar"
      @quitar="lineas.quitar"
      @guardar="lineas.guardar"
    />
    <ResultadoDelConteo v-else :ficha="ficha" />
    <DiferenciasDeLotes v-if="ficha.estado === 'cerrado'" :ficha="ficha" :recargar="f.recargar" />
    <FaltantesDelConteo
      v-if="ficha.estado === 'cerrado' && ficha.animalesContados > 0"
      :faltantes="faltantes.faltantes"
      :ficha="ficha"
      @dar-de-baja="faltantes.abrir"
    />

    <VentanaDeFaltante
      v-model="faltantes.ventana"
      :abierta="faltantes.ventana.abierta"
      :rotulo="faltantes.ventana.animal?.arete ?? faltantes.ventana.animal?.nombre ?? 'El animal'"
      :fecha="ficha.fecha"
      :errores="faltantes.errores"
      :enviando="faltantes.enviando"
      @cerrar="faltantes.ventana.abierta = false"
      @guardar="faltantes.guardar"
    />
    <VentanaDeAvisos
      :abierta="faltantes.avisos.length > 0"
      titulo="Faltante dado de baja"
      :avisos="faltantes.avisos"
      @continuar="faltantes.cerrarAvisos"
    />
    <VentanaDeAnulacion
      v-model="anulacion.edicion"
      titulo="Anular el conteo"
      :rotulo="tituloDeConteo(ficha)"
      consecuencia="El conteo queda anulado y ya no cuenta; si ya estaba cerrado, las bajas que haya hecho por faltantes no se deshacen solas."
      boton="Anular el conteo"
      :errores="anulacion.errores"
      :enviando="anulacion.enviando"
      @cerrar="anulacion.edicion.abierta = false"
      @guardar="anulacion.guardar"
    />
  </div>
  <p v-else-if="f.cargando.value" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <FichaNoEncontrada v-else :titulo="VENTANAS_GANADERIA.conteos.ficha" :volver="volver" />
</template>
