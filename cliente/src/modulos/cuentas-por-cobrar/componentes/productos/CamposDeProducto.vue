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
  AYUDA_DE_TIPO,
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
import CamposDePrecio from './CamposDePrecio.vue';
import ComponentesDelCombo from './ComponentesDelCombo.vue';

/** Los campos del producto; los usan la ventana y el formulario en página, así se ven igual. */
defineProps<{ errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeProducto>({ required: true });
const { articulos, conceptos, productos, exenciones } = usarOpcionesDeProducto();
const opcionesDeExencion = computed(() => [
  { valor: '', texto: 'Sin indicar' },
  ...exenciones.value.map(({ numero, texto }) => ({ valor: String(numero), texto })),
]);
const sesion = usarSesion();

watch(
  () => edicion.value.tipo,
  () => ajustarAlTipo(edicion.value),
);

const opcionesDeArticulo = computed(() => opcionesDeArticulos(articulos.value ?? [], edicion.value.articuloId));
const opcionesDeConcepto = computed(() =>
  opcionesDeConceptos(conceptos.value ?? [], edicion.value.conceptoDeIngresoId),
);
const opcionesDeTipo = computed(() =>
  opcionesDeLista(
    tiposDisponibles(controlaExistencias(sesion), edicion.value.tipo, puedeVenderSinBodega(sesion)),
    false,
  ),
);
const opcionesDeDescarga = computed(() =>
  opcionesDeLista(descargasDisponibles(sesion.moduloActivo('produccion'), edicion.value.descarga), false),
);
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
      <p class="mt-1 text-xs text-tierra-600 dark:text-tierra-300">{{ AYUDA_DE_TIPO[edicion.tipo] }}</p>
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
    <CampoSelector
      v-if="edicion.tipo === 'platillo'"
      v-model="edicion.descarga"
      etiqueta="Al vender"
      :opciones="opcionesDeDescarga"
      requerido
      :error="errores.descarga"
    />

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
