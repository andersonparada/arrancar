<script setup lang="ts">
import type { usarPantallaDelDia } from '../../composables/dia/usar-pantalla-del-dia';
import AvisoDeBorrador from './AvisoDeBorrador.vue';
import CorreccionDelDia from './CorreccionDelDia.vue';
import FormularioDelDia from './FormularioDelDia.vue';
import ResumenDelDia from './ResumenDelDia.vue';

/** Lo que se ve de un día ya traído: anotarlo, corregirlo o, si no se puede, solo leerlo. */
const props = defineProps<{ pantalla: ReturnType<typeof usarPantallaDelDia> }>();
const { pantalla: datos, guardado, escribible, borrador, anulacion, puedeAnular } = props.pantalla;
const nota = 'rounded-2xl bg-trigo-300/30 p-4 text-sm dark:bg-trigo-500/10';
</script>

<template>
  <div v-if="datos" class="space-y-4">
    <template v-if="datos.diaId && !escribible">
      <p :class="nota" role="status">
        {{
          guardado?.personasQueNoVe
            ? 'Este día tiene personas que usted no puede ver. Pida que lo corrija alguien con acceso a su grupo.'
            : 'Este día ya está anotado. Para cambiarlo, avise a la oficina.'
        }}
      </p>
      <ResumenDelDia v-if="guardado" :dia="guardado" />
    </template>
    <p v-else-if="!escribible" :class="nota" role="status">
      Esa cuadrilla ya tiene gente anotada ese día en «Contratistas y gente sin nombre». Pida a la oficina que lo
      revise.
    </p>
    <template v-else>
      <CorreccionDelDia v-if="guardado" :dia="guardado" :puede-anular="puedeAnular" @anular="anulacion.abrir" />
      <AvisoDeBorrador
        v-if="borrador.ofrecido.value"
        :guardado-en="borrador.ofrecido.value.guardadoEn"
        @seguir="borrador.seguir"
        @empezar="borrador.empezarDeNuevo"
      />
      <FormularioDelDia v-else :pantalla="props.pantalla" />
    </template>
  </div>
</template>
