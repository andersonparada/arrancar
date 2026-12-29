<script setup lang="ts">
import { computed, watch } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import {
  agregarComponente,
  ajustarAlTipo,
  llevaArticulo,
  OPCIONES_DE_CLASE_FISCAL,
  quitarComponente,
  type EdicionDeProducto,
} from '../../composables/productos/edicion-de-producto';
import {
  descargasDisponibles,
  opcionesDeArticulos,
  opcionesDeComponentes,
  opcionesDeConceptos,
  puedeVenderSinBodega,
  tiposDisponibles,
} from '../../composables/productos/opciones-de-producto';
import { controlaExistencias } from '../../composables/control-de-existencias';
import { usarOpcionesDeProducto } from '../../composables/productos/usar-opciones-de-producto';
import {
  ajustarAlMomento,
  avisoDeAlMomento,
  ayudaDeTipo,
  conNombresDeReceta,
  nombresDeDescarga,
  preguntaDeDescarga,
} from '../../composables/productos/nombres-de-producto';
import CamposDePrecio from './CamposDePrecio.vue';
import ComponentesDelCombo from './ComponentesDelCombo.vue';

/** Los campos del producto; los usan la ventana y el formulario en página, así se ven igual. */
defineProps<{ errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeProducto>({ required: true });
const { articulos, conceptos, productos, exenciones, alMomento } = usarOpcionesDeProducto();
const opcionesDeExencion = computed(() => [
  { valor: '', texto: 'Sin indicar' },
  ...exenciones.value.map(({ numero, texto }) => ({ valor: String(numero), texto })),
]);
const seHaceAlMomento = computed(() => alMomento.value.includes(edicion.value.articuloId ?? ''));
const avisoAlMomento = computed(() => avisoDeAlMomento(edicion.value.tipo, seHaceAlMomento.value));
watch(
  () => [seHaceAlMomento.value, edicion.value.tipo, edicion.value.descarga],
  () => ajustarAlMomento(edicion.value, seHaceAlMomento.value),
);
const sesion = usarSesion();
const conReceta = computed(() => sesion.moduloActivo('produccion'));
// Sin recetas solo hay una forma de descargar: no se pregunta, salvo que el producto ya tenga la otra.
const preguntaDescarga = computed(
  () => edicion.value.tipo === 'platillo' && (conReceta.value || edicion.value.descarga === 'receta'),
);

watch(
  () => edicion.value.tipo,
  () => ajustarAlTipo(edicion.value),
);

const opcionesDeArticulo = computed(() => opcionesDeArticulos(articulos.value ?? [], edicion.value.articuloId));
const opcionesDeConcepto = computed(() =>
  opcionesDeConceptos(conceptos.value ?? [], edicion.value.conceptoDeIngresoId),
);
const opcionesDeTipo = computed(() => {
  const tipos = tiposDisponibles(controlaExistencias(sesion), edicion.value.tipo, puedeVenderSinBodega(sesion));
  return opcionesDeLista(conNombresDeReceta(tipos, conReceta.value), false);
});
const opcionesDeDescarga = computed(() => {
  const posibles = descargasDisponibles(conReceta.value, edicion.value.descarga);
  const nombres = nombresDeDescarga(conReceta.value || edicion.value.descarga === 'receta');
  const claves = Object.keys(posibles).filter((clave) => !seHaceAlMomento.value || clave === 'receta');
  return opcionesDeLista(Object.fromEntries(claves.map((clave) => [clave, nombres[clave]!])), false);
});
const opcionesDeCombo = computed(() => opcionesDeComponentes(productos.value, edicion.value.id, null));
</script>

<template>
  <div class="space-y-4">
    <CampoTexto v-model="edicion.nombre" etiqueta="Nombre" requerido :error="errores.nombre" />
    <CampoTexto v-model="edicion.codigo" etiqueta="Código" :error="errores.codigo" />
    <div>
      <CampoSelector
        v-model="edicion.tipo"
        etiqueta="Tipo de producto"
        :opciones="opcionesDeTipo"
        requerido
        :error="errores.tipo"
      />
      <p class="mt-1 text-xs text-tierra-600 dark:text-tierra-300">{{ ayudaDeTipo(edicion.tipo, conReceta) }}</p>
    </div>

    <template v-if="llevaArticulo(edicion.tipo)">
      <p
        v-if="articulos === null"
        class="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100"
        role="status"
      >
        No se pueden leer los artículos de la bodega: no están disponibles o su usuario no tiene permiso para verlos.
        Pida acceso o use un producto de otro tipo.
      </p>
      <CampoSelector
        v-else
        v-model="edicion.articuloId"
        etiqueta="Artículo de bodega"
        :opciones="opcionesDeArticulo"
        requerido
        :error="errores.articuloId"
      />
    </template>
    <div v-if="preguntaDescarga">
      <CampoSelector
        v-model="edicion.descarga"
        :etiqueta="preguntaDeDescarga(conReceta)"
        :opciones="opcionesDeDescarga"
        requerido
        :error="errores.descarga"
      />
      <p
        v-if="edicion.descarga === 'receta' && !avisoAlMomento"
        class="mt-1 text-xs text-tierra-600 dark:text-tierra-300"
      >
        Necesita su receta «Al momento de venderlo», ya puesta en uso. Al vender salen sus ingredientes.
      </p>
    </div>

    <p v-if="avisoAlMomento" class="text-sm font-medium" role="status">{{ avisoAlMomento }}</p>

    <CamposDePrecio v-model="edicion" :errores="errores" />
    <ComponentesDelCombo
      v-if="edicion.tipo === 'combo'"
      v-model="edicion.componentes"
      :opciones="opcionesDeCombo"
      :error="errores.componentes"
      :errores="errores"
      @agregar="agregarComponente(edicion)"
      @quitar="quitarComponente(edicion, $event)"
    />
    <CampoSelector
      v-model="edicion.claseFiscal"
      etiqueta="Clase fiscal"
      :opciones="opcionesDeLista(OPCIONES_DE_CLASE_FISCAL, false)"
      requerido
      :error="errores.claseFiscal"
    />
    <CampoSelector
      v-if="edicion.claseFiscal === 'exenta' && exenciones.length"
      v-model="edicion.escenarioDeExencion"
      etiqueta="Base legal de la exención"
      :opciones="opcionesDeExencion"
      :error="errores.escenarioDeExencion"
    />
    <CampoTexto
      v-model="edicion.categoriaDeVenta"
      etiqueta="Categoría de venta"
      ayuda="Sirve para agrupar los productos en el mostrador y en los reportes."
      :error="errores.categoriaDeVenta"
    />
    <CampoSelector
      v-if="conceptos !== null"
      v-model="edicion.conceptoDeIngresoId"
      etiqueta="Concepto de ingreso"
      :opciones="opcionesDeConcepto"
      :error="errores.conceptoDeIngresoId"
    />
    <CampoInterruptor
      v-model="edicion.activo"
      etiqueta="Activo"
      descripcion="Un producto inactivo ya no se ofrece al vender."
    />
  </div>
</template>
