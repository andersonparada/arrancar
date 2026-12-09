<script setup lang="ts">
import { computed, ref } from 'vue';
import { Redo2, Undo2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { leerCampo } from '../../composables/formatos-de-cheque/campos-del-formato';
import type { Capa } from '../../composables/formatos-de-cheque/capas-del-formato';
import {
  accionDeTecla,
  esDestinoDeEscritura,
  type AccionDeTecla,
} from '../../composables/formatos-de-cheque/teclas-del-editor';
import { textoDeFueraDelPapel } from '../../composables/formatos-de-cheque/textos-del-editor';
import { usarEditorDeFormato } from '../../composables/formatos-de-cheque/usar-editor-de-formato';
import type { FormatoDeCheque } from '../../servicios/tipos-de-formatos-de-cheque';
import CruzDeFlechas from './CruzDeFlechas.vue';
import LeyendaDeCapas from './LeyendaDeCapas.vue';
import LienzoDelFormato from './LienzoDelFormato.vue';
import PanelDeMedidas from './PanelDeMedidas.vue';

/**
 * El editor visual de un formato de cheque (`docs/modulos/diseno-impresion-de-cheques.md` §13.7): el papel a escala
 * con un marco por campo, que se arrastra, se mueve con las flechas o con la cruz del celular, y un panel con las
 * medidas escritas. `capa` es la que se edita; `deAbajo`, el formato de la capa de abajo (los fantasmas y «Usar el de
 * la base»). El historial se vacía al cerrar o guardar: el padre vuelve a crear el editor con otra `key`.
 */
const props = withDefaults(defineProps<{ capa?: Capa; deAbajo: FormatoDeCheque | null; soloLectura?: boolean }>(), {
  capa: 'cuenta',
  soloLectura: false,
});
const formato = defineModel<FormatoDeCheque>({ required: true });
const editor = usarEditorDeFormato({
  formato,
  capa: () => props.capa,
  deAbajo: () => props.deAbajo,
  soloLectura: () => props.soloLectura,
});
const raiz = ref<HTMLElement | null>(null);
const panel = ref<HTMLElement | null>(null);

const campo = computed(() => leerCampo(formato.value, editor.lugar.clave));
const campoDeAbajo = computed(() => (props.deAbajo ? leerCampo(props.deAbajo, editor.lugar.clave) : null));
const clavesFuera = computed(() => editor.fueraDelPapel.map((fuera) => fuera.clave));
const esMarco = (destino: HTMLElement): boolean => destino.closest('[data-clave]') !== null;

function irAlPanel(): boolean {
  panel.value?.querySelector<HTMLElement>('input, select, button')?.focus();
  return true;
}

/** `Esc` en el panel devuelve el foco al marco; en cualquier otro lugar lo resuelve quien cerró la ventana. */
function volverAlMarco(destino: HTMLElement): boolean {
  if (!panel.value?.contains(destino)) return false;
  raiz.value?.querySelector<HTMLElement>(`[data-clave="${editor.lugar.clave}"]`)?.focus();
  return true;
}

function resolver(accion: AccionDeTecla, destino: HTMLElement): boolean {
  if (accion.tipo === 'volverAlMarco') return volverAlMarco(destino);
  if (accion.tipo === 'irAlPanel') return esMarco(destino) && irAlPanel();
  if (accion.tipo === 'mover' || accion.tipo === 'ancho') return esMarco(destino) && editor.ejecutar(accion);
  return editor.ejecutar(accion);
}

/** Las teclas del editor no actúan en los campos de texto (ahí son del campo), salvo `Esc`, que devuelve el foco al marco. */
function alTecla(evento: KeyboardEvent): void {
  const destino = evento.target as HTMLElement;
  if (evento.key === 'Enter' && destino.tagName === 'INPUT') evento.preventDefault();
  if (evento.key !== 'Escape' && esDestinoDeEscritura(destino)) return;
  const accion = accionDeTecla(evento, { arrastrando: editor.arrastrando !== null });
  if (!accion || !resolver(accion, destino)) return;
  evento.preventDefault();
  evento.stopPropagation();
}
</script>

<template>
  <section ref="raiz" class="min-w-0 space-y-3" aria-label="Editor visual del formato" @keydown="alTecla">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex gap-2">
        <BotonBase
          variante="secundario"
          pequeno
          :icono="Undo2"
          :deshabilitado="!editor.puedeDeshacer"
          @click="editor.deshacer()"
        >
          Deshacer
        </BotonBase>
        <BotonBase
          variante="secundario"
          pequeno
          :icono="Redo2"
          :deshabilitado="!editor.puedeRehacer"
          @click="editor.rehacer()"
        >
          Rehacer
        </BotonBase>
      </div>
      <LeyendaDeCapas :capa="capa" />
    </div>
    <p class="hidden text-xs text-tierra-600 sm:block dark:text-tierra-300">
      Arrastre un campo con el ratón o elíjalo y use las flechas: 0,5 mm cada vez, 5 mm con Mayús. Alt y las flechas
      izquierda o derecha cambian el ancho. Ctrl+Z deshace.
    </p>
    <p class="sr-only" role="status" aria-live="polite" aria-atomic="true">{{ editor.anuncio }}</p>

    <label class="flex flex-col gap-1.5">
      <span class="text-sm font-medium text-tierra-700 dark:text-tierra-200">Campo que se mueve</span>
      <select
        :value="editor.lugar.clave"
        class="w-full rounded-lg bg-white px-3 py-2.5 text-base ring-1 ring-tierra-200 focus:ring-2 focus:ring-campo-500 focus:outline-none sm:text-sm dark:bg-tierra-800 dark:ring-tierra-700"
        @change="editor.elegir(($event.target as HTMLSelectElement).value)"
      >
        <option v-for="lugar in editor.lugares" :key="lugar.clave" :value="lugar.clave">
          {{ lugar.etiqueta }}{{ lugar.usado ? '' : ' (no se usa)' }}
        </option>
      </select>
    </label>

    <LienzoDelFormato
      :formato="formato"
      :lugares="editor.lugares"
      :cajas="editor.cajas"
      :fantasmas="editor.fantasmas"
      :capas="editor.capas"
      :elegida="editor.lugar.clave"
      :solo-lectura="soloLectura"
      :fuera="clavesFuera"
      :arrastre="editor.arrastrando"
      @elegir="editor.elegir($event)"
      @arrastrar="(evento, que) => editor.arrastre.iniciar(evento, que)"
      @escala="editor.ponerEscala($event)"
    />
    <div v-if="!soloLectura" class="sm:hidden">
      <CruzDeFlechas :deshabilitado="!editor.lugar.usado" @mover="(dx, dy) => editor.mover(dx, dy)" />
    </div>

    <ul
      v-if="editor.fueraDelPapel.length"
      class="list-disc space-y-1 rounded-lg bg-red-50 p-3 pl-7 text-sm text-red-800 dark:bg-red-950 dark:text-red-200"
      role="alert"
    >
      <li v-for="fuera in editor.fueraDelPapel" :key="fuera.clave">
        {{ fuera.etiqueta }}: {{ textoDeFueraDelPapel(fuera.lados) }}
      </li>
    </ul>
    <ul
      v-if="editor.encimados.length"
      class="list-disc space-y-1 rounded-lg bg-trigo-300/30 p-3 pl-7 text-sm text-tierra-800 dark:bg-trigo-500/10 dark:text-trigo-300"
    >
      <li v-for="[uno, otro] in editor.encimados" :key="`${uno.clave}-${otro.clave}`">
        {{ uno.etiqueta }} y {{ otro.etiqueta }} se enciman. Si es a propósito (un talón pegado al cheque), no pasa
        nada.
      </li>
    </ul>

    <div ref="panel">
      <PanelDeMedidas
        :lugar="editor.lugar"
        :campo="campo"
        :de-abajo="campoDeAbajo"
        :capa="capa"
        :capa-de-origen="editor.capas[editor.lugar.clave] ?? 'base'"
        :solo-lectura="soloLectura"
        :lados="editor.ladosFuera"
        @escribir="(medida, valor) => editor.escribirMedida(medida, valor)"
        @quitar="editor.usarDeAbajo($event)"
        @usar="editor.usar($event)"
        @propiedad="editor.cambiarPropiedad($event)"
      />
    </div>
  </section>
</template>
