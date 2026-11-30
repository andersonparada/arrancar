<script setup lang="ts">
import { ArrowRightLeft, Building2, Hammer, QrCode, Split, SlidersHorizontal, Trash2 } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';

/**
 * Los botones de la ficha. Cada uno se ve solo con su permiso; si el servidor no admite la acción en el estado
 * del activo, lo dice al intentarla. Un activo dado de baja no se mueve.
 */
defineProps<{ activoId: string; dadoDeBaja: boolean; esEdificio: boolean; cantidad: number }>();
const router = useRouter();
const emit = defineEmits<{
  trasladar: [];
  mejora: [];
  estimacion: [];
  matricula: [];
  baja: [];
  dividir: [];
  separar: [];
}>();
</script>

<template>
  <BotonBase
    v-permiso="'activos-fijos.activos.ver'"
    variante="secundario"
    :icono="QrCode"
    @click="router.push({ name: 'activos-fijos.etiquetas', query: { ids: activoId } })"
  >
    Imprimir etiqueta
  </BotonBase>
  <template v-if="!dadoDeBaja">
    <BotonBase v-permiso="'activos-fijos.traslados.crear'" :icono="ArrowRightLeft" @click="emit('trasladar')">
      Trasladar
    </BotonBase>
    <BotonBase v-permiso="'activos-fijos.mejoras.crear'" variante="secundario" :icono="Hammer" @click="emit('mejora')">
      Mejora o costo posterior
    </BotonBase>
    <BotonBase
      v-permiso="'activos-fijos.activos.revisar-estimacion'"
      variante="secundario"
      :icono="SlidersHorizontal"
      @click="emit('estimacion')"
    >
      Revisar estimación
    </BotonBase>
    <BotonBase
      v-if="esEdificio"
      v-permiso="'activos-fijos.activos.revisar-estimacion'"
      variante="secundario"
      :icono="Building2"
      @click="emit('matricula')"
    >
      Cambiar matrícula o catastro
    </BotonBase>
    <BotonBase
      v-if="cantidad > 1"
      v-permiso="'activos-fijos.divisiones.crear'"
      variante="secundario"
      :icono="Split"
      @click="emit('dividir')"
    >
      Dividir
    </BotonBase>
    <BotonBase
      v-if="cantidad > 1"
      v-permiso="'activos-fijos.divisiones.crear'"
      variante="secundario"
      :icono="Split"
      @click="emit('separar')"
    >
      Separar en unidades
    </BotonBase>
    <BotonBase v-permiso="'activos-fijos.bajas.crear'" variante="peligro" :icono="Trash2" @click="emit('baja')">
      Dar de baja o vender
    </BotonBase>
  </template>
</template>
