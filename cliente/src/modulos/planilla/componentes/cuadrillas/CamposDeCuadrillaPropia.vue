<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { ayudaDelGrupoDePago, type EdicionDeCuadrilla } from '../../composables/cuadrillas/edicion-de-cuadrilla';
import { conceptoSirve, grupoSirve, opcionesVigentes } from '../../composables/cuadrillas/opciones-de-cuadrilla';
import type { Concepto } from '../../servicios/conceptos.api';
import type { GrupoDePago } from '../../servicios/grupos-de-pago.api';
import type { Puesto } from '../../servicios/puestos.api';
import type { Trabajador } from '../../servicios/trabajadores.api';

/** Lo de una cuadrilla de la empresa: en qué planilla cobran, con qué puesto entran y quién la dirige. */
const props = defineProps<{
  errores: Record<string, string>;
  listas: { grupos: GrupoDePago[]; puestos: Puesto[]; trabajadores: Trabajador[]; conceptos: Concepto[] };
  encargadoObligatorio: boolean;
}>();
const edicion = defineModel<EdicionDeCuadrilla>({ required: true });
const ayudaDelGrupo = ayudaDelGrupoDePago(
  usarSesion().config<'bloquear' | 'avisar'>('planilla.cuadrillas.jornadas_sin_repartir_al_aprobar', 'bloquear'),
);

const grupos = computed(() =>
  opcionesVigentes(props.listas.grupos, {
    sirve: grupoSirve(edicion.value.localidadId),
    nombre: (g) => g.nombre,
    elegido: edicion.value.grupoDePagoId,
  }),
);
const puestos = computed(() =>
  opcionesVigentes(props.listas.puestos, {
    sirve: (p) => p.activo,
    nombre: (p) => p.nombre,
    elegido: edicion.value.puestoId,
  }),
);
const encargados = computed(() =>
  opcionesVigentes(
    props.listas.trabajadores,
    { sirve: (t) => t.activo, nombre: (t) => t.nombre, elegido: edicion.value.encargadoTrabajadorId },
    props.encargadoObligatorio,
  ),
);
const conceptos = computed(() =>
  opcionesVigentes(
    props.listas.conceptos,
    { sirve: conceptoSirve, nombre: (c) => c.nombre, elegido: edicion.value.conceptoDeUnidadesId },
    false,
  ),
);
</script>

<template>
  <div class="grid gap-4 sm:grid-cols-2">
    <CampoSelector
      v-model="edicion.grupoDePagoId"
      etiqueta="Grupo de pago"
      requerido
      :ayuda="ayudaDelGrupo"
      :opciones="grupos"
      :error="errores.grupoDePagoId"
    />
    <CampoSelector
      v-model="edicion.puestoId"
      etiqueta="Puesto"
      requerido
      ayuda="Con él entra quien se dé de alta al repartir."
      :opciones="puestos"
      :error="errores.puestoId"
    />
    <CampoSelector
      v-model="edicion.encargadoTrabajadorId"
      etiqueta="Encargado"
      :requerido="encargadoObligatorio"
      ayuda="Representa a la empresa; cada persona cobra su propio pago."
      :opciones="encargados"
      :error="errores.encargadoTrabajadorId"
    />
    <CampoSelector
      v-if="edicion.unidad.trim()"
      v-model="edicion.conceptoDeUnidadesId"
      etiqueta="Concepto con el que se pagan las unidades"
      ayuda="Un ingreso por unidad. Sin él no se anotan unidades en las jornadas."
      :opciones="conceptos"
      :error="errores.conceptoDeUnidadesId"
    />
    <CampoTexto
      v-model="edicion.descripcionDelHecho"
      class="sm:col-span-2"
      etiqueta="Hecho que da fin al trabajo (opcional)"
      multilinea
      :longitud-maxima="300"
      contar
      ayuda="Pasa al contrato de quien se dé de alta al repartir; p. ej. «Hasta terminar la carga de la temporada»."
      :error="errores.descripcionDelHecho"
    />
  </div>
</template>
