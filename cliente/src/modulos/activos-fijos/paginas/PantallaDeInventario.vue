<script setup lang="ts">
import { ClipboardList, Lock } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import ContadoresDeInventario from '../componentes/inventarios/ContadoresDeInventario.vue';
import PanelDeConteo from '../componentes/inventarios/PanelDeConteo.vue';
import PropuestasDeInventario from '../componentes/inventarios/PropuestasDeInventario.vue';
import SobrantesDeInventario from '../componentes/inventarios/SobrantesDeInventario.vue';
import TarjetaDeLineaDeInventario from '../componentes/inventarios/TarjetaDeLineaDeInventario.vue';
import VentanasDeInventario from '../componentes/inventarios/VentanasDeInventario.vue';
import VistasDeLineas from '../componentes/inventarios/VistasDeLineas.vue';
import {
  dondeSeCuenta,
  textosDeListaVacia,
  tituloDeInventario,
} from '../composables/inventarios/edicion-de-inventario';
import { usarPantallaDeInventario } from '../composables/inventarios/usar-pantalla-de-inventario';
import { VENTANAS_ACTIVOS_FIJOS } from '../textos';

const props = defineProps<{ inventarioId: string }>();
const p = usarPantallaDeInventario(props.inventarioId);
const { inventario, lectura, propuestas, localidades, cierre, anulacion } = p;
const volver = {
  texto: `Volver a ${VENTANAS_ACTIVOS_FIJOS.inventarios.titulo}`,
  ruta: { name: 'activos-fijos.inventarios' },
};
</script>

<template>
  <div v-if="inventario" class="space-y-4">
    <EncabezadoPagina
      :titulo="tituloDeInventario(inventario)"
      :descripcion="dondeSeCuenta(inventario)"
      :volver="volver"
    >
      <span v-if="p.enCurso.value" v-permiso="'activos-fijos.inventarios.anular'" class="contents">
        <BotonBase variante="secundario" @click="anulacion.abrir">Anular</BotonBase>
      </span>
      <span v-if="p.enCurso.value" v-permiso="'activos-fijos.inventarios.cerrar'" class="contents">
        <BotonBase :icono="Lock" @click="cierre.abrir">Cerrar</BotonBase>
      </span>
    </EncabezadoPagina>

    <ContadoresDeInventario :conteo="inventario.conteo" />
    <PanelDeConteo
      v-if="p.enCurso.value && p.puedeContar"
      v-model:cantidad="lectura.cantidad.value"
      v-model:resultado="lectura.resultado.value"
      v-model:localidad-id="lectura.localidadId.value"
      v-model:busqueda="p.busqueda.value"
      :lectura="lectura.lectura.value"
      :linea="lectura.linea.value"
      :sin-linea="lectura.sinLinea.value"
      :ultima="lectura.ultima.value"
      :opciones-de-localidad="localidades.opcionesParaEncontrado.value"
      :aviso-de-mas="lectura.avisoDeMas.value"
      :enviando="lectura.enviando.value"
      :errores="lectura.errores.value"
      @leido="p.alLeer"
      @escrito="p.alEscribir"
      @guardar="lectura.guardar"
      @sobrante="lectura.anotarComoSobrante"
      @cancelar="lectura.cancelar"
    />

    <PropuestasDeInventario
      v-if="propuestas.hayPropuestas.value"
      :bajas="propuestas.bajas.propuestas.value"
      :elegidas="propuestas.bajas.elegidas.value.length"
      :esta-elegida="propuestas.bajas.estaElegida"
      :destinos="propuestas.destinos.value"
      :nombre-de-localidad="localidades.nombreDe"
      @alternar="propuestas.bajas.alternar"
      @dar-de-baja="propuestas.bajas.abrir"
      @trasladar="(destinoId) => propuestas.trasladar(destinoId, propuestas.destinos.value.get(destinoId) ?? [])"
    />
    <SobrantesDeInventario :sobrantes="inventario.sobrantes" />

    <VistasDeLineas v-model="p.vista.value" />
    <EstadoVacio
      v-if="!p.lineas.value.length"
      :icono="ClipboardList"
      v-bind="textosDeListaVacia({ busqueda: p.busqueda.value, vista: p.vista.value, enCurso: p.enCurso.value })"
    />
    <ul v-else class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      <li v-for="linea in p.lineas.value" :key="linea.activoId">
        <TarjetaDeLineaDeInventario
          :linea="linea"
          :en-curso="p.enCurso.value"
          :puede-contar="p.puedeContar"
          @contar="lectura.contarLinea"
        />
      </li>
    </ul>

    <VentanasDeInventario :inventario="inventario" :cierre="cierre" :anulacion="anulacion" :propuestas="propuestas" />
  </div>
  <p v-else-if="p.cargando.value" class="text-sm text-tierra-500">Cargando…</p>
  <FichaNoEncontrada v-else titulo="Inventario" :volver="volver" />
</template>
