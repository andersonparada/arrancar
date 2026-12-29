<script setup lang="ts">
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import AvisosDeLaCaminata from '../componentes/dibujos/AvisosDeLaCaminata.vue';
import FiguraDelTerreno from '../componentes/dibujos/FiguraDelTerreno.vue';
import InicioDeCaminata from '../componentes/dibujos/InicioDeCaminata.vue';
import ListaDeEsquinas from '../componentes/dibujos/ListaDeEsquinas.vue';
import PanelDelLadoCurvo from '../componentes/dibujos/PanelDelLadoCurvo.vue';
import PanelDeMarcado from '../componentes/dibujos/PanelDeMarcado.vue';
import ResumenDelDibujo from '../componentes/dibujos/ResumenDelDibujo.vue';
import { contornoDe, posicionesDe, puedeCerrar } from '../composables/dibujos/caminata';
import { usarCaminata } from '../composables/dibujos/usar-caminata';
import { AVISO_DE_BLOQUEO } from '../composables/dibujos/usar-pantalla-encendida';

const props = defineProps<{ parcelaId: string }>();
const c = usarCaminata(props.parcelaId);
const { parcela, caminata, fase, cargando, ajeno, enviando, problemaDeEnvio, ajustes } = c;
const segundos = usarSesion().config('parcelas.dibujos.segundos_por_esquina', 20);
const volver = computed(() => ({
  texto: 'Volver a la parcela',
  ruta: { name: 'parcelas.parcelas.ficha', params: { parcelaId: props.parcelaId } },
}));
const problemas = computed(() => [
  c.ubicacion.error.value,
  c.marcado.problema.value,
  c.pantalla.sinBloqueo.value ? AVISO_DE_BLOQUEO : null,
]);
</script>

<template>
  <div v-if="parcela" class="mx-auto max-w-2xl space-y-4">
    <EncabezadoPagina
      titulo="Caminar el terreno"
      :descripcion="`${parcela.codigo} · ${parcela.nombre}`"
      :volver="volver"
    />
    <AvisosDeLaCaminata :ajeno="ajeno" :en-pausa="fase === 'pausa'" @seguir="c.seguir" @descartar="c.descartar" />
    <InicioDeCaminata v-if="fase === 'inicio'" :segundos="segundos" @empezar="c.seguir" />
    <PanelDeMarcado
      v-if="fase === 'caminando'"
      :calidad="c.calidad.value"
      :lectura="c.ubicacion.ultima.value"
      :restan="c.marcado.restan.value"
      :marcadas="caminata.esquinas.length"
      :puede-cerrar="puedeCerrar(caminata)"
      :problemas="problemas"
      :bloqueado="c.curva.detenida.value"
      @marcar="c.marcarEsquina"
      @cancelar="c.marcado.cancelar"
      @pausar="c.pausar"
    >
      <PanelDelLadoCurvo
        :curva="caminata.curva ?? null"
        :hay-esquinas="caminata.esquinas.length > 0"
        :acciones="c.curva"
      />
    </PanelDeMarcado>
    <ResumenDelDibujo
      v-if="fase === 'resumen'"
      :caminata="caminata"
      :ajustes="ajustes"
      :enviando="enviando"
      :problema="problemaDeEnvio"
      @guardar="c.guardar"
      @descartar="c.descartar"
    />
    <FiguraDelTerreno
      v-if="contornoDe(caminata).length > 1"
      :posiciones="posicionesDe(caminata)"
      :orilla="contornoDe(caminata)"
      :cerrada="caminata.cerrada"
      :etiqueta="`Forma marcada con ${caminata.esquinas.length} esquinas`"
    />
    <ListaDeEsquinas :caminata="caminata" @nombrar="c.nombrar" @deshacer="c.deshacerUltima" />
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
</template>
