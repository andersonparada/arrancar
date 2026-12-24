import { describe, expect, it } from 'vitest';
import * as edicion from './edicion-del-dia';
import { labores } from './labores-para-elegir';
import { otrasLaboresDe, ordenAlAbrir } from './gente-de-la-labor';
import { porId } from './reglas-del-dia';
import { siguienteDia } from './semana-del-dia';
import * as textos from './textos-del-dia';
import { CORTE, LIMPIA, RIEGO, pantallaDePrueba } from './pantalla-de-prueba.soporte';

const propuesta = () => edicion.diaPropuesto(pantallaDePrueba());
const SABADO = { fecha: '2027-01-09', personas: ['ana', 'beto'] };
const barra = (dia: edicion.DiaEnEdicion) => textos.textoDeLaBarra(dia, SABADO);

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
  it('compara con quienes vinieron de verdad el último día', () => {
    const dia = propuesta();
    expect(barra(dia)).toEqual({ texto: '2 vinieron.', nota: 'La misma gente del sábado 9.' });
    edicion.marcar(dia, dia.personas[1]!, 'falto');
    expect(barra(dia)).toEqual({ texto: '1 vino, 1 faltó.', nota: 'El sábado 9 vinieron 2.' });
    expect(textos.textoDeLaBarra(dia, null).nota).toBe('Es el primer día de esta cuadrilla: revise la lista.');
  });

  it('dice quién quedó sin labor y no ofrece el futuro', () => {
    const dia = propuesta();
    edicion.tocarEnTarjeta(dia.tarjetas[0]!, 'beto');
    expect(barra(dia)).toEqual({ texto: '1 sin labor: beto.' });
    expect(siguienteDia('2027-01-31', '2027-02-02')).toBe('2027-02-01');
    expect(siguienteDia('2027-02-02', '2027-02-02')).toBeNull();
  });

  it('dice cuándo quedó a medias, con la fecha solo si no fue hoy y sin doble punto', () => {
    const guardado = new Date(2027, 0, 12, 20, 40).toISOString();
    expect(textos.textoDelBorrador(guardado, new Date(2027, 0, 12))).toMatch(/a medias a las 8:40\s?p[^.]*.\s?m\.$/);
    expect(textos.textoDelBorrador(guardado, new Date(2027, 0, 13))).toContain('el martes 12 a las');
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

describe('la cuenta y los avisos de la barra', () => {
  it('dice las faltas y los permisos, para que cuadre con la lista', () => {
    const dia = propuesta();
    edicion.marcar(dia, dia.personas[0]!, 'falto');
    edicion.marcar(dia, dia.personas[1]!, 'permiso');

    expect(barra(dia).texto).toBe('0 vinieron, 1 faltó, 1 con permiso.');
  });

  it('antes del primer día de la cuadrilla no dice que es el primero', () => {
    expect(textos.textoDeLaBarra(propuesta(), null, '2027-01-19').nota).toBe('No hay días anteriores para comparar.');
    expect(textos.avisoSinDiasAntes('2027-01-19')).toContain('desde el martes 19: toque a quienes vinieron');
    expect(textos.avisoSinDiasAntes(null)).toContain('Primer día de esta cuadrilla');
  });

  it('anuncia un solo aviso, el más urgente', () => {
    const todo = { rechazos: ['ana: no'], rara: {}, faltantes: 'Falta cuántas cajas.' };
    expect(textos.resumenDeAvisos(todo)).toBe('No se guardó: ver por qué');
    expect(textos.resumenDeAvisos({ ...todo, rechazos: [] })).toBe('Revise una cantidad');
    expect(textos.resumenDeAvisos({ faltantes: 'Falta.' })).toBe('Faltan cantidades');
    expect(textos.resumenDeAvisos({ rechazos: [], rara: null, faltantes: null })).toBeNull();
  });
});
