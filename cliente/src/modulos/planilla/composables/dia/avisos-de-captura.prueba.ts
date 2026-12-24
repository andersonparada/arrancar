import { describe, expect, it, vi } from 'vitest';
import { cantidadesRaras } from './cantidades-raras';
import * as edicion from './edicion-del-dia';
import { irALaCasillaDeLaLabor } from './ir-a-la-casilla';
import { destinoDeLasHoras, textoDeLasCantidades, textoDeLasHoras } from './lo-que-falta';
import { CORTE, LIMPIA, RIEGO, pantallaDePrueba } from './pantalla-de-prueba.soporte';
import { porId } from './reglas-del-dia';
import { sumaDeLaTarjeta, sumasDelDia, resumenDeAnulacion } from './textos-del-dia';

const ANTES = { porPersona: 80, total: 200, fecha: '2027-01-09' };
const formas = porId([CORTE, LIMPIA, RIEGO]);
const conHistoria = porId([{ ...CORTE, antes: ANTES }]);
const propuesta = () => edicion.diaPropuesto(pantallaDePrueba());

function conCantidades(...cantidades: string[]) {
  const dia = propuesta();
  dia.tarjetas[0]!.renglones.forEach((r, i) => (r.cantidad = cantidades[i] ?? ''));
  return dia;
}

describe('una cantidad fuera de lo normal', () => {
  it('pregunta al pasar de tres veces lo mayor de antes, y vuelve a preguntar si cambia', () => {
    expect(cantidadesRaras(conCantidades('240', '80'), conHistoria)).toEqual([]);

    const [rara] = cantidadesRaras(conCantidades('314533', '80'), conHistoria);

    expect(rara).toMatchObject({ clave: 1, ref: 'ana', texto: 'ana lleva 314,533 cajas en Corte. ¿Está bien?' });
    expect(cantidadesRaras(conCantidades('314534'), conHistoria)[0]!.llave).not.toBe(rara!.llave);
  });

  it('sin historia compara con la mediana del grupo, y con pocas cantidades no dice nada', () => {
    const dia = conCantidades('40', '900');
    expect(cantidadesRaras(dia, formas)).toEqual([]);
    edicion.tocarEnTarjeta(dia.tarjetas[0]!, 'dora');
    dia.tarjetas[0]!.renglones[2]!.cantidad = '45';

    expect(cantidadesRaras(dia, formas).map((r) => r.ref)).toEqual(['beto']);
  });

  it('del total del grupo dice cuánto fue el mayor de antes', () => {
    const dia = propuesta();
    Object.assign(dia.tarjetas[0]!, { modo: 'total_del_grupo', total: '88276' });

    expect(cantidadesRaras(dia, conHistoria)[0]!.texto).toBe(
      'Corte suma 88,276 cajas; el sábado 9 fueron 200. ¿Está bien?',
    );
  });
});

describe('lo que falta, dicho antes de guardar', () => {
  it('junta todas las labores sin horas y sin cantidades', () => {
    const dia = propuesta();
    for (const forma of [RIEGO, { ...RIEGO, formaDeLaborId: 'otra' }]) {
      edicion.tocarEnTarjeta(edicion.agregarTarjeta(dia, forma), 'ana');
    }
    const todas = porId([CORTE, RIEGO, { ...RIEGO, formaDeLaborId: 'otra', labor: 'Limpia' }]);

    expect(textoDeLasHoras(dia, todas)).toBe('Faltan las horas de Riego y Limpia.');
    expect(sumaDeLaTarjeta(dia.tarjetas[1]!, RIEGO)).toBe('1 persona, faltan las horas');
    expect(textoDeLasCantidades(dia, todas)).toBe('Falta cuántas cajas en Corte. Puede guardar y completarlo después.');
  });

  it('«Guardado» dice cuántos vinieron y quién faltó; anular avisa de las labores en Cultivos', () => {
    const dia = propuesta();
    edicion.marcar(dia, dia.personas[1]!, 'falto');
    expect(sumasDelDia(dia, formas)[0]).toBe('1 vino. Faltaron: beto.');
    const anulado = { fecha: '2027-01-12', cuadrilla: 'La uno', personas: [1], tarjetas: [{ lugar: {} }] };
    expect(resumenDeAnulacion(anulado, true)).toContain('También se anulan sus labores en Cultivos.');
    expect(resumenDeAnulacion(anulado)).not.toContain('Cultivos');
  });
});

describe('ir a la casilla', () => {
  const casilla = (persona: string, value: string) => ({ dataset: { persona }, value, focus: vi.fn() });

  it('lleva a la de la persona o a la primera vacía de la labor', () => {
    const [ana, beto] = [casilla('ana', '4'), casilla('beto', '')];
    const tarjeta = { querySelectorAll: () => [ana, beto] };
    const raiz = { querySelector: () => tarjeta } as unknown as ParentNode;

    irALaCasillaDeLaLabor(raiz, { clave: 1 });
    expect(beto.focus).toHaveBeenCalled();
    irALaCasillaDeLaLabor(raiz, { clave: 1, ref: 'ana' });
    expect(ana.focus).toHaveBeenCalled();
  });
});

describe('la propuesta', () => {
  it('en un primer día deja al final a quien ya está anotado en otra parte', () => {
    const pantalla = pantallaDePrueba();
    pantalla.personas.unshift({ ...pantalla.personas[0]!, trabajadorId: 'zoe', nombre: 'zoe', yaAnotado: 1 });
    const dia = edicion.diaPropuesto({ ...pantalla, ultimoConGente: null });
    expect(dia.personas.map((p) => p.ref).slice(-2)).toEqual(['zoe', 'eva']);
  });

  it('la labor que ayer fue general no vuelve a preguntar dónde', () => {
    const pantalla = pantallaDePrueba();
    pantalla.formas = [{ ...CORTE, enSiembra: true }];
    pantalla.siembras = [{ cicloId: 'c', codigo: 'M', nombre: 'Maíz', cultivo: 'Maíz', texto: 'Maíz', parcelas: [] }];
    expect(edicion.diaPropuesto(pantalla).tarjetas[0]!.faltaElLugar).toBe(true);
    pantalla.tarjetas[0]!.general = true;
    expect(edicion.diaPropuesto(pantalla).tarjetas[0]!.faltaElLugar).toBeUndefined();
  });
});

describe('«Poner las horas»', () => {
  it('solo cuando las horas son lo que impide guardar', () => {
    const dia = propuesta();
    edicion.agregarTarjeta(dia, RIEGO);
    edicion.tocarEnTarjeta(dia.tarjetas.at(-1)!, 'ana');
    const horas = textoDeLasHoras(dia, formas);

    expect(destinoDeLasHoras(horas, dia, formas)).toEqual({ clave: dia.tarjetas.at(-1)!.clave });
    expect(destinoDeLasHoras('Diga dónde se hizo Corte.', dia, formas)).toBeNull();
    expect(destinoDeLasHoras(null, dia, formas)).toBeNull();
  });
});

describe('con una cifra mal escrita', () => {
  it('no dice a la vez que falta y que se puede guardar, ni suma', () => {
    const dia = conCantidades('-5', '');

    expect(textoDeLasCantidades(dia, formas)).toBeNull();
    expect(sumaDeLaTarjeta(dia.tarjetas[0]!, formas.get(dia.tarjetas[0]!.formaDeLaborId)!)).toContain(
      'hay cifras por revisar',
    );
  });
});
