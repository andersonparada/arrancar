<script setup lang="ts">
import { Pencil } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { detallesDePlantacion, parcelasDeLaPlantacion } from '../composables/plantaciones/detalles-de-plantacion';
import { OPCIONES_DE_ESTADO_DE_PLANTACION } from '../composables/plantaciones/edicion-de-plantacion';
import { usarFichaDePlantacion } from '../composables/plantaciones/usar-ficha-de-plantacion';
import { usarAjustesDeSuperficie } from '../composables/superficie/usar-ajustes-de-superficie';
import AccionesDeLigadura from '../componentes/carga-inicial/AccionesDeLigadura.vue';
import CargaDeLaPlantacion from '../componentes/carga-inicial/CargaDeLaPlantacion.vue';
import AccionesDeLaPlantacion from '../componentes/plantaciones/AccionesDeLaPlantacion.vue';
import VentanaDeAccionDePlantacion from '../componentes/plantaciones/VentanaDeAccionDePlantacion.vue';
import CiclosDeLaPlantacion from '../componentes/plantaciones/CiclosDeLaPlantacion.vue';
import ParcelasDelRegistro from '../componentes/siembra/ParcelasDelRegistro.vue';
import { VENTANAS_CULTIVOS } from '../textos';

const props = defineProps<{ plantacionId: string }>();
const router = useRouter();
const ficha = usarFichaDePlantacion(props.plantacionId);
const { plantacion, ciclos, veCiclos, cargando, fallo, acciones, ligadura } = ficha;
const { mostrar } = usarAjustesDeSuperficie();
const volver = { texto: `Volver a ${VENTANAS_CULTIVOS.plantaciones.titulo}`, ruta: { name: 'cultivos.plantaciones' } };
const editar = () =>
  router.push({ name: 'cultivos.plantaciones.editar', params: { plantacionId: props.plantacionId } });
</script>

<template>
  <div v-if="plantacion" class="space-y-4">
    <EncabezadoPagina
      :titulo="plantacion.codigo"
      :descripcion="`${plantacion.cultivoNombre} · ${plantacion.localidadNombre}`"
      :volver="volver"
    >
      <InsigniaBase :tono="plantacion.estado === 'retirada' || plantacion.estado === 'perdida' ? 'rojo' : 'campo'">
        {{ OPCIONES_DE_ESTADO_DE_PLANTACION[plantacion.estado] }}
      </InsigniaBase>
      <AccionesDeLaPlantacion :estado="plantacion.estado" :ligada="ligadura?.ligada.value" @accion="acciones.abrir" />
      <AccionesDeLigadura
        v-if="ligadura"
        :lectura="ligadura.lectura.value"
        @ligar="ligadura.ligado.abrir"
        @desligar="ligadura.desligado.abrir"
      />
      <BotonBase v-permiso="'cultivos.plantaciones.editar'" variante="secundario" :icono="Pencil" @click="editar">
        Editar
      </BotonBase>
    </EncabezadoPagina>

    <CargaDeLaPlantacion v-if="ligadura" :ligadura="ligadura" :plantacion="plantacion.codigo" />
    <DatosDelRegistro :detalles="detallesDePlantacion(plantacion, mostrar)" />
    <ParcelasDelRegistro titulo="Parcelas sembradas" :parcelas="parcelasDeLaPlantacion(plantacion, mostrar)" />
    <CiclosDeLaPlantacion v-if="veCiclos" :ciclos="ciclos" :cargando="cargando" />
    <VentanaDeAccionDePlantacion :acciones="acciones" :plantacion="plantacion.codigo" />
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <FichaNoEncontrada v-else-if="fallo" :titulo="VENTANAS_CULTIVOS.plantaciones.titulo" :volver="volver" />
</template>
