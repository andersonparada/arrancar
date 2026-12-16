<script setup lang="ts">
import { Ban, Pencil, Scissors, Sprout } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { avisosDelCiclo, detallesDeCiclo, parcelasDelCiclo } from '../composables/ciclos/detalles-de-ciclo';
import { OPCIONES_DE_ESTADO_DE_CICLO } from '../composables/ciclos/edicion-de-ciclo';
import { usarFichaDeCiclo } from '../composables/ciclos/usar-ficha-de-ciclo';
import { usarAjustesDeSuperficie } from '../composables/superficie/usar-ajustes-de-superficie';
import PanelesDeCosecha from '../componentes/ciclos/PanelesDeCosecha.vue';
import PanelDeDivisiones from '../componentes/divisiones/PanelDeDivisiones.vue';
import VentanasDeDivision from '../componentes/divisiones/VentanasDeDivision.vue';
import ResumenDelCiclo from '../componentes/ciclos/ResumenDelCiclo.vue';
import VentanaDeAnulacionDeCiclo from '../componentes/ciclos/VentanaDeAnulacionDeCiclo.vue';
import VentanaDeSiembra from '../componentes/ciclos/VentanaDeSiembra.vue';
import PestanasDeFicha from '../componentes/siembra/PestanasDeFicha.vue';
import CostosDelCiclo from '../componentes/labores/CostosDelCiclo.vue';
import PanelDeAplicaciones from '../componentes/aplicaciones/PanelDeAplicaciones.vue';
import PanelDeLabores from '../componentes/labores/PanelDeLabores.vue';
import PanelDePresupuesto from '../componentes/presupuesto/PanelDePresupuesto.vue';
import { VENTANAS_CULTIVOS } from '../textos';

const props = defineProps<{ cicloId: string }>();
const router = useRouter();
const ficha = usarFichaDeCiclo(props.cicloId);
const { ciclo, cargando, fallo, pestana } = ficha;
const { siembra, anulacion } = ficha.acciones;
const { mostrar } = usarAjustesDeSuperficie();
const volver = { texto: `Volver a ${VENTANAS_CULTIVOS.ciclos.titulo}`, ruta: { name: 'cultivos.ciclos' } };
const editar = () => router.push({ name: 'cultivos.ciclos.editar', params: { cicloId: props.cicloId } });
</script>

<template>
  <div v-if="ciclo" class="space-y-4">
    <EncabezadoPagina
      :titulo="`${ciclo.codigo} · ${ciclo.nombre}`"
      :descripcion="ciclo.localidadNombre"
      :volver="volver"
    >
      <InsigniaBase :tono="ciclo.estado === 'anulado' ? 'rojo' : 'campo'">
        {{ OPCIONES_DE_ESTADO_DE_CICLO[ciclo.estado] }}
      </InsigniaBase>
      <template v-if="ficha.abierto.value">
        <BotonBase
          v-if="ciclo.estado === 'planificado'"
          v-permiso="'cultivos.ciclos.editar'"
          :icono="Sprout"
          @click="siembra.abrir"
        >
          Registrar siembra
        </BotonBase>
        <BotonBase v-permiso="'cultivos.ciclos.editar'" variante="secundario" :icono="Pencil" @click="editar">
          Editar
        </BotonBase>
        <span
          v-if="ficha.veCostos && ciclo.estado === 'en_curso'"
          v-permiso="'cultivos.ciclos.dividir'"
          class="contents"
        >
          <BotonBase variante="secundario" :icono="Scissors" @click="ficha.divisiones.dividir.abrir">Dividir</BotonBase>
        </span>
        <BotonBase v-permiso="'cultivos.ciclos.anular'" variante="fantasma" :icono="Ban" @click="anulacion.abrir">
          Anular
        </BotonBase>
      </template>
    </EncabezadoPagina>

    <PestanasDeFicha
      v-if="ficha.pestanas.length > 1"
      v-model="pestana"
      :pestanas="ficha.pestanas"
      etiqueta="Secciones del ciclo"
    />
    <div id="panel-de-la-ficha" role="tabpanel" :aria-labelledby="`pestana-de-la-ficha-${pestana}`" tabindex="0">
      <ResumenDelCiclo
        v-if="pestana === 'resumen'"
        :avisos="avisosDelCiclo(ciclo)"
        :detalles="detallesDeCiclo(ciclo, mostrar)"
        :parcelas="parcelasDelCiclo(ciclo, mostrar)"
      />
      <PanelDeLabores v-else-if="pestana === 'labores' && ficha.labores" :labores="ficha.labores" />
      <PanelDeAplicaciones v-else-if="pestana === 'insumos' && ficha.aplicaciones" :aplicaciones="ficha.aplicaciones" />
      <CostosDelCiclo v-else-if="pestana === 'costos' && ficha.costos" :auxiliar="ficha.costos" />
      <PanelDeDivisiones v-else-if="pestana === 'divisiones'" :divisiones="ficha.divisiones" :ciclo-id="cicloId" />
      <PanelDePresupuesto
        v-else-if="pestana === 'presupuesto' && ficha.presupuesto"
        :presupuesto="ficha.presupuesto"
        :ciclo="ciclo"
      />
      <PanelesDeCosecha v-else :ficha="ficha" :ciclo="ciclo" :pestana="pestana" />
    </div>

    <VentanaDeSiembra
      v-model="siembra.edicion.value"
      :errores="siembra.errores.value"
      :enviando="siembra.enviando.value"
      :ciclo="ciclo.nombre"
      @cerrar="siembra.edicion.value.abierta = false"
      @guardar="siembra.guardar"
    />
    <VentanasDeDivision :divisiones="ficha.divisiones" :ciclo="ciclo" />
    <VentanaDeAnulacionDeCiclo
      v-model="anulacion.edicion.value"
      :errores="anulacion.errores.value"
      :enviando="anulacion.enviando.value"
      :ciclo="ciclo.nombre"
      @cerrar="anulacion.edicion.value.abierta = false"
      @anular="anulacion.guardar"
    />
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <FichaNoEncontrada v-else-if="fallo" :titulo="VENTANAS_CULTIVOS.ciclos.titulo" :volver="volver" />
</template>
