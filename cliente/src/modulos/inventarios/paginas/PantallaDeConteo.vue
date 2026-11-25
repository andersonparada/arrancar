<script setup lang="ts">
import { ClipboardList, FileText, Lock } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import VentanaDeMotivo from '../componentes/compartido/VentanaDeMotivo.vue';
import ContadoresDeConteo from '../componentes/conteos/ContadoresDeConteo.vue';
import PanelDeLectura from '../componentes/conteos/PanelDeLectura.vue';
import TarjetaDeLineaDeConteo from '../componentes/conteos/TarjetaDeLineaDeConteo.vue';
import VentanaDeCierreDeConteo from '../componentes/conteos/VentanaDeCierreDeConteo.vue';
import VistasDeLineas from '../componentes/conteos/VistasDeLineas.vue';
import {
  avisoDeLaBodegaEnConteo,
  detallesDeLaFichaDeConteo,
  tituloDeConteo,
} from '../composables/conteos/detalles-de-conteo';
import { usarPantallaDeConteo } from '../composables/conteos/usar-pantalla-de-conteo';
import { VENTANAS_INVENTARIOS } from '../textos';

const props = defineProps<{ conteoId: string }>();
const {
  conteo,
  cargando,
  vista,
  busqueda,
  lineas,
  enCurso,
  puedeContar,
  lectura,
  cierre,
  anulacion,
  alLeer,
  alEscribir,
} = usarPantallaDeConteo(props.conteoId);
const volver = { texto: `Volver a ${VENTANAS_INVENTARIOS.conteos.titulo}`, ruta: { name: 'inventarios.conteos' } };
</script>

<template>
  <div v-if="conteo" class="space-y-4">
    <EncabezadoPagina :titulo="tituloDeConteo(conteo)" :descripcion="conteo.bodegaNombre" :volver="volver">
      <BotonBase
        v-if="conteo.estado === 'cerrado'"
        variante="secundario"
        :icono="FileText"
        @click="$router.push({ name: 'inventarios.conteos.acta', params: { conteoId } })"
      >
        Acta
      </BotonBase>
      <span v-if="enCurso" v-permiso="'inventarios.conteos.anular'" class="contents">
        <BotonBase variante="secundario" @click="anulacion.abrir">Anular</BotonBase>
      </span>
      <span v-if="enCurso" v-permiso="'inventarios.conteos.cerrar'" class="contents">
        <BotonBase :icono="Lock" @click="cierre.abrir">Cerrar</BotonBase>
      </span>
    </EncabezadoPagina>

    <p v-if="enCurso" role="status" class="rounded-lg bg-trigo-300/30 px-3 py-2 text-sm dark:bg-trigo-500/20">
      {{ avisoDeLaBodegaEnConteo(conteo) }}
    </p>
    <ContadoresDeConteo :resumen="conteo.resumen" />
    <div v-if="enCurso && puedeContar">
      <PanelDeLectura
        v-model:cantidad="lectura.cantidad.value"
        v-model:busqueda="busqueda"
        :codigo="lectura.codigo.value"
        :candidatas="lectura.candidatas.value"
        :elegida="lectura.elegida.value"
        :ultima="lectura.ultima.value"
        :enviando="lectura.enviando.value"
        :errores="lectura.errores.value"
        @leido="alLeer"
        @escrito="alEscribir"
        @elegir="lectura.elegirLinea"
        @guardar="lectura.guardar"
        @cancelar="lectura.cancelar"
      />
    </div>
    <DatosDelRegistro v-if="!enCurso" :detalles="detallesDeLaFichaDeConteo(conteo)" />

    <VistasDeLineas v-model="vista" />
    <EstadoVacio
      v-if="!lineas.length"
      :icono="ClipboardList"
      :titulo="
        busqueda ? 'Nada coincide con lo escrito' : vista === 'pendientes' ? 'No queda nada por contar' : 'Sin líneas'
      "
      :descripcion="
        enCurso && !busqueda && vista === 'pendientes' ? 'Cuando termine, cierre el inventario.' : undefined
      "
    />
    <ul v-else class="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      <li v-for="linea in lineas" :key="`${linea.articuloId}|${linea.loteId}`">
        <TarjetaDeLineaDeConteo
          :linea="linea"
          :en-curso="enCurso"
          :puede-contar="puedeContar"
          @contar="lectura.elegirLinea"
        />
      </li>
    </ul>

    <VentanaDeCierreDeConteo
      v-model="cierre.edicion.value"
      :conteo="conteo"
      :enviando="cierre.enviando.value"
      :errores="cierre.errores.value"
      @cerrar="cierre.edicion.value.abierta = false"
      @guardar="cierre.guardar"
    />
    <VentanaDeMotivo
      v-model="anulacion.edicion.value"
      :titulo="`Anular ${tituloDeConteo(conteo)}`"
      resumen="Se descarta este conteo y lo anotado se pierde; no se crea ningún ajuste ni cambia el inventario. Solo se puede anular mientras está en curso."
      texto-del-boton="Anular"
      :enviando="anulacion.enviando.value"
      :errores="anulacion.errores.value"
      @cerrar="anulacion.edicion.value.abierta = false"
      @guardar="anulacion.guardar"
    />
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
  <FichaNoEncontrada v-else titulo="Inventario físico" :volver="volver" />
</template>
