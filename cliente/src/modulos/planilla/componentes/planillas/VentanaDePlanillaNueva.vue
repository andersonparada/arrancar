<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import {
  avisoDeLaPrimera,
  avisoDelInicio,
  avisoDelMesPartido,
  conElTipo,
  type EdicionDePlanillaNueva,
} from '../../composables/planillas/edicion-de-planilla';
import type { GrupoDePago } from '../../servicios/grupos-de-pago.api';

/**
 * Crear una planilla ordinaria: se elige el grupo y el servidor propone el período que sigue (con sus fechas de pago y
 * de seguridad social). Las fechas se pueden corregir, pero el servidor exige un período completo del grupo (la primera puede empezar el día de
 * inicio de la empresa).
 */
const props = defineProps<{
  grupos: GrupoDePago[];
  errores: Record<string, string>;
  enviando: boolean;
  sugiriendo: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDePlanillaNueva>({ required: true });

const avisos = computed(() =>
  [avisoDelInicio(edicion.value) ?? avisoDeLaPrimera(edicion.value), avisoDelMesPartido(edicion.value)].filter(
    (aviso): aviso is string => aviso !== null,
  ),
);

const TIPOS: { valor: EdicionDePlanillaNueva['tipo']; texto: string }[] = [
  { valor: 'ordinaria', texto: 'Ordinaria (el pago de cada período)' },
  { valor: 'vacaciones', texto: 'Vacaciones (se pagan antes de salir)' },
];
const deVacaciones = computed(() => edicion.value.tipo === 'vacaciones');
const cambiarTipo = (tipo: EdicionDePlanillaNueva['tipo'] | undefined): void =>
  void (edicion.value = conElTipo(edicion.value, tipo ?? 'ordinaria'));

const opcionesDeGrupo = computed(() =>
  props.grupos
    .filter((g) => g.activo)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    .map((g) => ({ valor: g.id as string | null, texto: g.nombre })),
);
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Nueva planilla" @cerrar="emit('cerrar')">
    <form id="form-planilla-nueva" class="space-y-4" @submit.prevent="emit('guardar')">
      <p
        v-if="!opcionesDeGrupo.length"
        class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10"
        role="status"
      >
        No hay grupos de pago que pueda usar. Cree uno en «Grupos de pago» y asígnele personas antes de hacer una
        planilla.
      </p>
      <CampoSelector :model-value="edicion.tipo" etiqueta="Tipo" :opciones="TIPOS" @update:model-value="cambiarTipo" />
      <p v-if="deVacaciones" class="text-sm text-tierra-600 dark:text-tierra-300">
        Entran las vacaciones ya registradas que empiezan entre estas dos fechas, del mismo mes.
      </p>
      <CampoSelector
        v-model="edicion.grupoDePagoId"
        etiqueta="Grupo de pago"
        requerido
        :opciones="opcionesDeGrupo"
        :error="errores.grupoDePagoId"
      />
      <p v-if="sugiriendo" class="text-sm text-tierra-500" role="status">Buscando el período que sigue…</p>
      <p
        v-for="aviso in avisos"
        :key="aviso"
        class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10"
        role="status"
      >
        {{ aviso }}
      </p>
      <div class="grid gap-4 sm:grid-cols-2">
        <CampoTexto
          v-model="edicion.desde"
          :etiqueta="deVacaciones ? 'Salen desde el' : 'Del'"
          tipo="date"
          requerido
          :error="errores.desde"
        />
        <CampoTexto
          v-model="edicion.hasta"
          :etiqueta="deVacaciones ? 'Hasta los que salen el' : 'Al'"
          tipo="date"
          requerido
          :error="errores.hasta"
        />
        <CampoTexto
          v-model="edicion.fechaDePago"
          etiqueta="Fecha de pago"
          tipo="date"
          :ayuda="
            deVacaciones
              ? 'Si la deja vacía, el último día hábil antes de salir.'
              : 'Si la deja vacía, se paga al terminar el período.'
          "
          :error="errores.fechaDePago"
        />
        <CampoTexto
          v-model="edicion.mesDeSeguridadSocial"
          etiqueta="Mes del IGSS"
          tipo="date"
          :ayuda="
            deVacaciones ? 'Si lo deja vacío, el mes de la fecha de pago.' : 'Primer día del mes en que se declara.'
          "
          :error="errores.mesDeSeguridadSocial"
        />
      </div>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-planilla-nueva" :cargando="enviando">Crear planilla</BotonBase>
    </template>
  </VentanaModal>
</template>
