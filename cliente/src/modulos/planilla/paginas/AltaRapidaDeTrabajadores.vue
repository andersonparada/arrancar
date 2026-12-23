<script setup lang="ts">
import { Plus } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import CamposDelLoteRapido from '../componentes/trabajadores/CamposDelLoteRapido.vue';
import FilaDePersonaRapida from '../componentes/trabajadores/FilaDePersonaRapida.vue';
import ResultadoDeAltaRapida from '../componentes/trabajadores/ResultadoDeAltaRapida.vue';
import { TOPE_DE_PERSONAS, erroresDelLote } from '../composables/trabajadores/edicion-de-alta-rapida';
import { usarAltaRapida } from '../composables/trabajadores/usar-alta-rapida';
import { VENTANAS_PLANILLA } from '../textos';

/** Dar de alta a varias personas a la vez (las que empiezan juntas): lo del lote una vez y una tarjeta por persona. */
const router = useRouter();
const ventana = VENTANAS_PLANILLA.trabajadores;
const alta = usarAltaRapida();
const { edicion, referencias, errores, geografia } = alta;
const volver = { texto: `Volver a ${ventana.titulo}`, ruta: { name: 'planilla.trabajadores' } };
const irALaLista = (): Promise<unknown> => router.push(volver.ruta);
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina
      :titulo="ventana.altaRapida"
      descripcion="Para varias personas que empiezan juntas: nombre, sexo y vecindad de cada persona. El puesto pone el pago y el contrato."
      :volver="volver"
    />
    <p v-if="alta.cargando.value" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <ResultadoDeAltaRapida
      v-else-if="alta.resultado.value"
      :altas="alta.resultado.value"
      @otro-lote="alta.otroLote"
      @ir-a-la-lista="irALaLista"
    />
    <form v-else class="space-y-4" novalidate @submit.prevent="alta.guardar">
      <TarjetaBase>
        <h2 class="mb-3 text-base font-semibold">Para todo el grupo</h2>
        <CamposDelLoteRapido
          v-model="edicion"
          :errores="errores"
          :puestos="referencias.puestos.value"
          :grupos="referencias.grupos.value"
          :localidades="referencias.localidades.value"
          :contrato="alta.contrato.value"
          @elegir-puesto="alta.elegirPuesto"
        />
      </TarjetaBase>
      <TarjetaBase>
        <h2 class="mb-3 text-base font-semibold">Personas ({{ edicion.personas.length }} de {{ TOPE_DE_PERSONAS }})</h2>
        <p
          v-for="mensaje in erroresDelLote(errores)"
          :key="mensaje"
          class="mb-2 text-sm text-red-700 dark:text-red-400"
          role="alert"
        >
          {{ mensaje }}
        </p>
        <div class="space-y-3">
          <FilaDePersonaRapida
            v-for="(persona, indice) in edicion.personas"
            :key="persona.clave"
            v-model="edicion.personas[indice]!"
            :numero="indice + 1"
            :posicion="indice"
            :errores="errores"
            :departamentos="geografia.departamentos.value"
            :municipios="geografia.municipiosDe(persona.departamentoCodigo)"
            @quitar="alta.quitarFila(indice)"
          />
        </div>
        <BotonBase
          class="mt-3"
          variante="secundario"
          :icono="Plus"
          :deshabilitado="edicion.personas.length >= TOPE_DE_PERSONAS"
          @click="alta.agregarFila"
        >
          Agregar otra persona
        </BotonBase>
      </TarjetaBase>
      <div class="flex justify-end gap-2">
        <BotonBase variante="secundario" @click="irALaLista">Cancelar</BotonBase>
        <BotonBase tipo="submit" :cargando="alta.enviando.value">Dar de alta</BotonBase>
      </div>
    </form>
  </div>
</template>
