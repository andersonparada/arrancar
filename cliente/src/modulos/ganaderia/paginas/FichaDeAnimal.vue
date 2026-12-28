<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { Pencil, ScrollText } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import AccionesDeLaFicha from '../componentes/animales/AccionesDeLaFicha.vue';
import LineaDeTiempo from '../componentes/animales/LineaDeTiempo.vue';
import PestanasDeAnimal from '../componentes/animales/PestanasDeAnimal.vue';
import PestanaDePesos from '../componentes/pesos/PestanaDePesos.vue';
import PestanaDeReproduccion from '../componentes/reproduccion/PestanaDeReproduccion.vue';
import PestanaDeLeche from '../componentes/leche/PestanaDeLeche.vue';
import PestanaDeSanidad from '../componentes/sanidad/PestanaDeSanidad.vue';
import VentanaDeIdentificacion from '../componentes/animales/VentanaDeIdentificacion.vue';
import VentanaDeReclasificacion from '../componentes/animales/VentanaDeReclasificacion.vue';
import { detallesDeFicha } from '../composables/animales/detalles-de-animal';
import { etiquetasDeAnimal, tituloDeAnimal } from '../composables/animales/filtros-del-hato';
import { usarFichaDeAnimal } from '../composables/animales/usar-ficha-de-animal';
import { pestanasDeLaFicha } from '../composables/animales/pestanas-de-la-ficha';
import { nombreDeCategoria } from '../composables/animales/textos-de-animales';
import { avisoDeEspecie } from '../composables/especies';

const props = defineProps<{ animalId: string }>();
const router = useRouter();
const f = usarFichaDeAnimal(props.animalId);
const { ficha } = f;
const reclasificacion = reactive(f.reclasificacion);
const identificacion = reactive(f.identificacion);
const pestana = ref('datos');
const sesion = usarSesion();
const PESTANAS = computed(() => pestanasDeLaFicha({ puede: sesion.puede, animal: ficha.value }));
const volver = { texto: 'Volver al hato', ruta: { name: 'ganaderia.hato' } };

async function eliminar(): Promise<void> {
  if (await f.eliminar()) await router.push({ name: 'ganaderia.hato' });
}
</script>

<template>
  <div v-if="ficha" class="space-y-4">
    <EncabezadoPagina
      :titulo="tituloDeAnimal(ficha)"
      :descripcion="`${nombreDeCategoria(ficha.categoria)}${ficha.nombre && ficha.arete ? ` · ${ficha.nombre}` : ''}`"
      :volver="volver"
    >
      <InsigniaBase v-for="etiqueta in etiquetasDeAnimal(ficha)" :key="etiqueta" tono="trigo">{{
        etiqueta
      }}</InsigniaBase>
      <BotonBase
        v-permiso="'ganaderia.animales.editar'"
        variante="secundario"
        :icono="Pencil"
        @click="router.push({ name: 'ganaderia.animales.editar', params: { animalId } })"
      >
        Corregir
      </BotonBase>
      <BotonBase
        v-permiso="'ganaderia.reportes.ver'"
        variante="secundario"
        :icono="ScrollText"
        @click="router.push({ name: 'ganaderia.reportes.kardex', params: { animalId } })"
      >
        Kárdex
      </BotonBase>
    </EncabezadoPagina>

    <AccionesDeLaFicha
      :ficha="ficha"
      :rotulo="tituloDeAnimal(ficha)"
      @mover="f.mover"
      @reclasificar="reclasificacion.abrir"
      @identificar="identificacion.abrir"
      @eliminar="eliminar"
      @vender="f.vender"
      @dar-de-baja="f.darDeBaja"
      @recargar="f.recargar"
    />

    <p v-if="ficha.sexo === 'hembra' && avisoDeEspecie(ficha.especie)" class="text-sm" role="note">
      {{ avisoDeEspecie(ficha.especie) }}
    </p>
    <PestanasDeAnimal v-model="pestana" :pestanas="PESTANAS" />
    <div id="panel-del-animal" role="tabpanel">
      <DatosDelRegistro v-if="pestana === 'datos'" :detalles="detallesDeFicha(ficha)" />
      <LineaDeTiempo v-else-if="pestana === 'linea'" :eventos="f.eventos.value" />
      <PestanaDePesos v-else-if="pestana === 'pesos'" :animal-id="animalId" />
      <PestanaDeReproduccion
        v-else-if="pestana === 'reproduccion'"
        :animal-id="animalId"
        :rotulo="tituloDeAnimal(ficha)"
        :especie="ficha.especie"
        @cambio="f.recargar"
      />
      <PestanaDeSanidad v-else-if="pestana === 'sanidad'" :animal-id="animalId" :especie="ficha.especie" />
      <PestanaDeLeche v-else :animal-id="animalId" />
    </div>

    <VentanaDeReclasificacion
      v-model="reclasificacion.edicion"
      :animal="ficha"
      :errores="reclasificacion.errores"
      :enviando="reclasificacion.enviando"
      @cerrar="reclasificacion.edicion.abierta = false"
      @guardar="reclasificacion.guardar"
    />
    <VentanaDeIdentificacion
      v-model="identificacion.edicion"
      :errores="identificacion.errores"
      :enviando="identificacion.enviando"
      @cerrar="identificacion.edicion.abierta = false"
      @guardar="identificacion.guardar"
    />
  </div>
  <p v-else-if="f.cargando.value" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <FichaNoEncontrada v-else titulo="Animal" :volver="volver" />
</template>
