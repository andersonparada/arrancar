import { createRenderer, h, nextTick, reactive } from 'vue';
import { describe, expect, it } from 'vitest';
import * as edicion from '../../composables/dia/edicion-del-dia';
import { pantallaDePrueba } from '../../composables/dia/pantalla-de-prueba.soporte';
import type { HorarioDeLaPantalla } from '../../servicios/dias-de-cuadrilla.tipos';
import HorarioDelDia from './HorarioDelDia.vue';

interface Nodo {
  texto: string;
  hijos: Nodo[];
  padre: Nodo | null;
  alTocar?: (evento: unknown) => void;
}

const nodo = (texto = ''): Nodo => ({ texto, hijos: [], padre: null });

/** Un renderizador sin DOM que conserva el árbol, para hallar un botón por lo que dice y tocarlo. */
const { createApp } = createRenderer<Nodo, Nodo>({
  patchProp: (...[elemento, clave, , valor]) => {
    if (clave === 'onClick') elemento.alTocar = valor as Nodo['alTocar'];
  },
  insert: (hijo, padre) => {
    hijo.padre = padre;
    padre.hijos.push(hijo);
  },
  remove: (hijo) => void (hijo.padre!.hijos = hijo.padre!.hijos.filter((otro) => otro !== hijo)),
  createElement: () => nodo(),
  createText: (texto) => nodo(texto),
  createComment: () => nodo(),
  setText: (elemento, texto) => void (elemento.texto = texto),
  setElementText: (elemento, texto) => void (elemento.hijos = [nodo(texto)]),
  parentNode: (elemento) => elemento.padre,
  nextSibling: () => null,
});

const leer = (desde: Nodo): string => [desde.texto, ...desde.hijos.map(leer)].join(' ').replace(/\s+/g, ' ').trim();

const boton = (desde: Nodo, dice: string): Nodo | undefined =>
  desde.alTocar && leer(desde).includes(dice)
    ? desde
    : desde.hijos.map((hijo) => boton(hijo, dice)).find((hallado) => hallado);

const corto: HorarioDeLaPantalla = { modo: 'corto', horas: '4.00', puedeResponder: true };
const todo: HorarioDeLaPantalla = { modo: 'todo_el_dia', horas: null, puedeResponder: true };

describe('el botón del día completo', () => {
  it('aparece, y al tocarlo no deja el día completo más las horas que ya caben en él', async () => {
    const dia = reactive(edicion.diaPropuesto({ ...pantallaDePrueba(), horario: corto }));
    const [ana, beto] = dia.personas;
    ana!.horasExtra = '4';
    beto!.horasExtra = '6';
    const raiz = nodo();
    createApp({ render: () => h(HorarioDelDia, { modelValue: dia, fecha: '2027-01-16', horario: todo }) }).mount(raiz);

    boton(raiz, 'Ese día se trabajó completo, no 4 horas')!.alTocar!(new Event('click'));
    await nextTick();

    expect([ana!.horasDeJornada, ana!.horasExtra, beto!.horasExtra]).toEqual([8, '', '2']);
    expect(dia.horasCortas).toBeUndefined();
    expect(leer(raiz)).toContain(
      'Revise las horas de más de ana, beto: se descontaron las que ya caben en las 8 horas',
    );
  });
});
