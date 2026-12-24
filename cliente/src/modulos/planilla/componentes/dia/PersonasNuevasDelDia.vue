<script setup lang="ts">
import type { Departamento, Municipio } from '@/modulos/core/servicios/geografia.api';
import { nombreDe, quitarPersona, type DiaEnEdicion } from '../../composables/dia/edicion-del-dia';
import type { DatosParaAltasDelDia } from '../../servicios/dias-de-cuadrilla.tipos';
import PrimerDiaDeLaPersona from '../jornadas/PrimerDiaDeLaPersona.vue';
import FilaDePersonaRapida from '../trabajadores/FilaDePersonaRapida.vue';

/** Los datos de quienes llegaron sin ficha: se dan de alta al guardar el día. */
defineProps<{
  datos: DatosParaAltasDelDia | null;
  fecha: string;
  errores: Record<string, string>;
  departamentos: Departamento[];
  municipiosDe: (codigo: string | null) => Municipio[];
}>();
const dia = defineModel<DiaEnEdicion>({ required: true });
const nuevas = () => dia.value.personas.filter((p) => p.nueva);
</script>

<template>
  <ul class="space-y-3">
    <li v-for="(persona, indice) in nuevas()" :key="persona.ref" class="space-y-2">
      <FilaDePersonaRapida
        v-model="persona.nueva!"
        :numero="indice + 1"
        :titulo="persona.nueva!.nombres.trim() ? nombreDe(persona) : undefined"
        :posicion="indice"
        :errores="errores"
        :departamentos="departamentos"
        :municipios="municipiosDe(persona.nueva!.departamentoCodigo)"
        @quitar="quitarPersona(dia, persona.ref)"
      />
      <PrimerDiaDeLaPersona
        :model-value="persona"
        :datos="datos && { fecha, vigenteDesde: datos.vigenteDesde }"
        :errores="{
          primerDia: errores[`personas.${indice}.primerDia`] ?? '',
          motivoDelPrimerDia: errores[`personas.${indice}.motivoDelPrimerDia`] ?? '',
        }"
        del-dia
      />
    </li>
  </ul>
</template>
