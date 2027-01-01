<script setup lang="ts">
import { computed } from 'vue';
import CampoDeMoneda from '@/modulos/core/componentes/CampoDeMoneda.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { hoyEnIso } from '../../composables/animales/edicion-de-animal';
import { opcionesDePotreros } from '../../composables/animales/opciones-de-animal';
import { propositosPara } from '../../composables/animales/textos-de-animales';
import { conRasgo, opcionesDeEspecie, seLlamaPorNombre, type Especie } from '../../composables/especies';
import { opcionesDeClase, type ClaseDeAnimal } from '../../composables/salidas/clase-de-animal';
import type { EdicionDeCompra } from '../../composables/salidas/edicion-de-compra';
import type { PotreroParaElegir } from '../../servicios/catalogos.api';
import type { LotesPorCabezas } from '../../composables/cabezas/usar-lotes-por-cabezas';
import CabezasQueSeCompran from '../cabezas/CabezasQueSeCompran.vue';
import SelectorDeQueSale from '../cabezas/SelectorDeQueSale.vue';
import CampoDePotrero from '../potreros/CampoDePotrero.vue';
import FilasDeAnimalesComprados from './FilasDeAnimalesComprados.vue';

/** Todos los campos de una compra de ganado, en tarjetas por tema: la compra, lo que se paga y los animales. */
const props = defineProps<{
  errores: Record<string, string>;
  fincas: OpcionDeRegistro[];
  terceros: OpcionDeRegistro[];
  razas: OpcionDeRegistro[];
  potreros: PotreroParaElegir[];
  especies: Especie[];
  /** La unidad de peso de la empresa: el peso se escribe en ella y el servidor lo guarda en kilos. */
  unidadDePeso: string;
  cabezas: LotesPorCabezas;
}>();
const emit = defineEmits<{
  agregar: [cantidad: number, clase: ClaseDeAnimal | null];
  agregarVarios: [cantidad: number, clase: ClaseDeAnimal | null];
  quitar: [clave: number];
}>();
const edicion = defineModel<EdicionDeCompra>({ required: true });

const hoy = hoyEnIso();
const potrerosDeLaFinca = computed(() => opcionesDePotreros(props.potreros, edicion.value.localidadId));
const opcionesDeEspecies = computed(() =>
  Object.entries(opcionesDeEspecie(conRasgo(props.especies, 'porAnimal'), edicion.value.especie)).map(
    ([valor, texto]) => ({ valor, texto }),
  ),
);
const conAnimales = computed(() => conRasgo(props.especies, 'porAnimal').length > 0);
const clases = computed(() => opcionesDeClase(edicion.value.especie));
const conNombre = computed(() => seLlamaPorNombre(edicion.value.especie));
const propositos = computed(() =>
  Object.entries(propositosPara(edicion.value.especie))
    .map(([valor, texto]) => ({ valor, texto }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es')),
);
const IVA = [
  { valor: null, texto: 'Elija una opción' },
  { valor: 'si', texto: 'Sí, incluye IVA' },
  { valor: 'no', texto: 'No, el IVA va aparte' },
];
const incluyeIva = computed<string | null>({
  get: () => (edicion.value.precioIncluyeIva === null ? null : edicion.value.precioIncluyeIva ? 'si' : 'no'),
  set: (valor) => (edicion.value.precioIncluyeIva = valor === null ? null : valor === 'si'),
});
</script>

<template>
  <div class="space-y-4">
    <TarjetaBase>
      <h2 class="mb-4 font-semibold">La compra</h2>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoTexto
          v-model="edicion.fecha"
          etiqueta="Fecha en que llegaron"
          tipo="date"
          :maximo="hoy"
          requerido
          :error="errores.fecha"
        />
        <CampoSelector
          v-model="edicion.localidadId"
          etiqueta="Finca que recibe"
          :opciones="fincas"
          requerido
          :error="errores.localidadId"
          @update:model-value="edicion.parcelaId = null"
        />
        <CampoDePotrero
          v-if="!edicion.porCabezas"
          v-model="edicion.parcelaId"
          etiqueta="Potrero que los recibe"
          :opciones="potrerosDeLaFinca"
          :hay-finca="!!edicion.localidadId"
          :error="errores.parcelaId"
        />
        <CampoSelector
          v-model="edicion.proveedorId"
          etiqueta="Vendedor"
          :opciones="terceros"
          :error="errores.proveedorId"
        />
        <CampoTexto
          v-if="!edicion.proveedorId"
          v-model="edicion.proveedor"
          etiqueta="Nombre del vendedor (si no está en Proveedores)"
          :longitud-maxima="150"
          :error="errores.proveedor"
        />
        <CampoTexto
          v-model="edicion.guiaDeMovilizacion"
          etiqueta="Guía de movilización"
          sin-correccion
          :longitud-maxima="40"
          ayuda="Si falta, el sistema se lo recordará: la guía acompaña al ganado que se mueve."
          :error="errores.guiaDeMovilizacion"
        />
        <CampoTexto
          v-model="edicion.fechaDeLaGuia"
          etiqueta="Fecha de la guía"
          tipo="date"
          :maximo="hoy"
          :error="errores.fechaDeLaGuia"
        />
      </div>
    </TarjetaBase>

    <TarjetaBase>
      <h2 class="mb-1 font-semibold">Lo pactado con el vendedor</h2>
      <p class="mb-4 text-sm text-tierra-600 dark:text-tierra-300">
        Es informativo. El costo contable sale de la factura del Libro de compras, que se liga después de registrar.
      </p>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoTexto
          v-model="edicion.pesoTotal"
          :etiqueta="`Peso total (${unidadDePeso})`"
          modo-de-entrada="decimal"
          sin-correccion
          :error="errores.pesoTotal"
        />
        <CampoTexto
          v-model="edicion.precioTotal"
          etiqueta="Precio total pactado"
          modo-de-entrada="decimal"
          sin-correccion
          :error="errores.precioTotal"
        />
        <CampoDeMoneda v-model="edicion.moneda" :error="errores.moneda" />
        <CampoSelector
          v-if="edicion.precioTotal.trim()"
          v-model="incluyeIva"
          etiqueta="¿El precio incluye IVA?"
          :opciones="IVA"
          requerido
          :error="errores.precioIncluyeIva"
        />
      </div>
    </TarjetaBase>

    <TarjetaBase class="space-y-3">
      <h2 class="font-semibold">Qué entra</h2>
      <SelectorDeQueSale
        v-if="cabezas.lotes.value.length && conAnimales"
        v-model="edicion.porCabezas"
        etiqueta="Qué entra"
        animales="Animales con arete"
      />
      <CabezasQueSeCompran
        v-if="edicion.porCabezas"
        v-model="edicion.lineas"
        :del-dia="cabezas"
        :localidad-id="edicion.localidadId"
        :error="errores.lineas"
      />
      <template v-else>
        <p class="mb-4 text-sm text-tierra-600 dark:text-tierra-300">
          Lo que comparten todos se elige una vez; abajo, un renglón por animal con su arete{{
            conNombre ? ' o su nombre' : ''
          }}
          y qué es.
        </p>
        <div class="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <CampoSelector v-model="edicion.especie" etiqueta="Especie" :opciones="opcionesDeEspecies" requerido />
          <CampoSelector v-model="edicion.razaId" etiqueta="Raza" :opciones="razas" />
          <CampoSelector v-model="edicion.proposito" etiqueta="Para qué sirven" :opciones="propositos" requerido />
        </div>
        <FilasDeAnimalesComprados
          v-model="edicion.animales"
          :errores="errores"
          :con-nombre="conNombre"
          :clases="clases"
          @agregar="(cantidad, clase) => emit('agregar', cantidad, clase)"
          @agregar-varios="(cantidad, clase) => emit('agregarVarios', cantidad, clase)"
          @quitar="(clave) => emit('quitar', clave)"
        />
      </template>
    </TarjetaBase>

    <TarjetaBase>
      <CampoTexto
        v-model="edicion.observaciones"
        etiqueta="Observaciones"
        multilinea
        :longitud-maxima="300"
        contar
        :error="errores.observaciones"
      />
    </TarjetaBase>
  </div>
</template>
