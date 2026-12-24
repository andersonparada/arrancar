import { describe, expect, it } from 'vitest';
import * as edicion from './edicion-del-dia';
import { labores } from './labores-para-elegir';
import { otrasLaboresDe, ordenAlAbrir } from './gente-de-la-labor';
import { porId } from './reglas-del-dia';
import { diaAnteriorAnotado, propuestos, siguienteDia } from './semana-del-dia';
import * as textos from './textos-del-dia';
import { CORTE, LIMPIA, RIEGO, pantallaDePrueba } from './pantalla-de-prueba.soporte';

const propuesta = () => edicion.diaPropuesto(pantallaDePrueba());
const barra = (dia: edicion.DiaEnEdicion) =>
  textos.textoDeLaBarra(dia, { refs: propuestos(pantallaDePrueba()), fecha: '2027-01-09' });

describe('las sumas', () => {
  it('suma las cantidades y avisa las que faltan', () => {
    const tarjeta = propuesta().tarjetas[0]!;
    expect(textos.sumaDeLaTarjeta(tarjeta, CORTE)).toBe('2 personas, falta cuántas cajas');
    tarjeta.renglones[0]!.cantidad = '45';
    expect(textos.sumaDeLaTarjeta(tarjeta, CORTE)).toBe('2 personas, 45 cajas en total; falta lo de 1 persona');
    tarjeta.renglones[1]!.cantidad = '135';
    expect(textos.sumaDeLaTarjeta(tarjeta, CORTE)).toBe('2 personas, 180 cajas en total');
  });

  it('con total del grupo muestra el total escrito, y por hora las horas', () => {
    const tarjeta = propuesta().tarjetas[0]!;
    Object.assign(tarjeta, { modo: 'total_del_grupo', total: '100' });
    expect(textos.sumaDeLaTarjeta(tarjeta, CORTE)).toBe('2 personas, 100 cajas en total');
    tarjeta.renglones.forEach((r) => (r.horas = '4.5'));
    expect(textos.sumaDeLaTarjeta(tarjeta, RIEGO)).toBe('2 personas, 9 horas en total');
    expect(textos.sumaDeLaTarjeta(tarjeta, LIMPIA)).toBe('2 personas');
  });

  it('dice el resultado antes de poner la misma cantidad a todos', () => {
    expect(textos.resultadoDeRepetir(4, '45', 'caja')).toBe('4 personas × 45 = 180 cajas');
    expect(textos.resultadoDeRepetir(4, '', 'caja')).toBeNull();
  });

  it('no inventa plurales de abreviaturas', () => {
    expect(textos.enPlural('quintal', 2)).toBe('quintales');
    expect(textos.enPlural('qq', 2)).toBe('qq');
    expect(textos.enPlural('caja', 1)).toBe('caja');
  });
});

describe('la barra y la semana', () => {
  it('dice si es igual que el último día, o a quién le falta labor', () => {
    const dia = propuesta();
    expect(barra(dia)).toBe('2 presentes, igual que el sábado 9');
    edicion.tocarEnTarjeta(dia.tarjetas[0]!, 'beto');
    expect(barra(dia)).toBe('1 de 2 con labor. Faltan: beto');
  });

  it('toma el día anterior de la semana y no ofrece el futuro', () => {
    expect(diaAnteriorAnotado(pantallaDePrueba())).toBe('2027-01-09');
    expect(siguienteDia('2027-01-31', '2027-02-02')).toBe('2027-02-01');
    expect(siguienteDia('2027-02-02', '2027-02-02')).toBeNull();
  });
});

describe('elegir', () => {
  it('pone primero las labores con precio, cada grupo por nombre', () => {
    const grupos = labores([RIEGO, { ...LIMPIA, tienePrecio: false }, CORTE], '');
    expect(grupos.map((g) => g.formas.map((f) => f.labor))).toEqual([['Corte', 'Riego'], ['Limpia']]);
    expect(labores([CORTE], 'RIE')).toEqual([]);
  });

  it('al abrir una labor van arriba quienes no tienen otra', () => {
    const dia = propuesta();
    const limpia = edicion.agregarTarjeta(dia, LIMPIA);
    edicion.tocarEnTarjeta(dia.tarjetas[0]!, 'ana');
    expect(ordenAlAbrir(dia, limpia)).toEqual(['ana', 'beto']);
    const formas = porId([CORTE, LIMPIA]);
    expect(otrasLaboresDe(dia, { ref: 'beto', tarjeta: limpia, formas })).toBe('también en Corte');
  });
});
