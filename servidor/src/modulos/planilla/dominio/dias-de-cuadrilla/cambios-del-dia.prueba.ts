import { describe, expect, it } from 'vitest';
import * as cambios from './cambios-del-dia.js';

const tarjeta = (id: string, datos: Partial<cambios.TarjetaComparable> = {}): cambios.TarjetaComparable => ({
  id,
  formaDeLaborId: 'corte',
  textoDelLugar: null,
  cadaUnoEnLoSuyo: false,
  generalElegido: false,
  orden: 1,
  modoDeCantidad: 'por_persona',
  totalDelGrupo: null,
  ...datos,
});

const renglon = (datos: Partial<cambios.RenglonComparable> = {}): cambios.RenglonComparable => ({
  tarjetaId: 't1',
  parte: '1.0000',
  horas: null,
  cantidad: '10.00',
  precio: '2.0000',
  precioPendiente: false,
  usaJornalDeLaPersona: false,
  ...datos,
});

const persona = (trabajadorId: string, datos: Partial<cambios.RenglonComparable> = {}): cambios.PersonaComparable => ({
  asistencia: {
    trabajadorId,
    situacion: 'presente',
    parte: '1.0000',
    causaDelDiaIncompleto: null,
    horas: null,
    horasExtra: null,
    conSueldo: false,
  },
  renglones: [renglon(datos)],
});

const comparar = (
  guardadas: cambios.PersonaComparable[],
  nuevas: cambios.PersonaComparable[],
  enPlanilla: string[] = [],
) => cambios.compararPersonas({ guardadas, nuevas }, new Set(enPlanilla));

const quienes = (lista: cambios.PersonaComparable[]) => lista.map(({ asistencia }) => asistencia.trabajadorId);

describe('tarjetas al corregir', () => {
  it('conserva la fila de la misma labor y lugar, aunque cambie de orden o de total', () => {
    const { escritas, cambiadas, agregadas, retiradas } = cambios.emparejarTarjetas(
      [tarjeta('t1'), tarjeta('t2', { textoDelLugar: 'Lote 1' })],
      [tarjeta('n1', { orden: 2 }), tarjeta('n2', { textoDelLugar: 'Lote 2' })],
    );

    expect(escritas.map(({ id }) => id)).toEqual(['t1', 'n2']);
    expect(cambiadas.map(({ id }) => id)).toEqual(['t1']);
    expect(agregadas.map(({ id }) => id)).toEqual(['n2']);
    expect(retiradas).toEqual(['t2']);
  });

  it('escoger «Trabajo general» conserva la fila y la marca como cambiada', () => {
    const { cambiadas, agregadas } = cambios.emparejarTarjetas(
      [tarjeta('t1')],
      [tarjeta('n1', { generalElegido: true })],
    );

    expect(cambiadas).toEqual([expect.objectContaining({ id: 't1', generalElegido: true })]);
    expect(agregadas).toEqual([]);
  });

  it('con dos iguales, cada una conserva la de su orden', () => {
    const guardadas = [tarjeta('t1'), tarjeta('t2', { orden: 2 })];
    const { escritas, cambiadas } = cambios.emparejarTarjetas(guardadas, [tarjeta('n2', { orden: 2 }), tarjeta('n1')]);

    expect(escritas.map(({ id }) => id)).toEqual(['t2', 't1']);
    expect(cambiadas).toEqual([]);
  });
});

describe('personas al corregir', () => {
  it('lo mismo escrito de otra forma no es un cambio', () => {
    const resultado = comparar([persona('a')], [persona('a', { parte: '1', cantidad: '10', precio: '2' })]);

    expect(resultado).toEqual({ retiradas: [], agregadas: [], tomadas: [] });
  });

  it('reemplaza solo a quien cambió, quita a quien ya no viene y agrega a quien faltaba', () => {
    const resultado = comparar(
      [persona('a'), persona('b'), persona('c')],
      [persona('a'), persona('b', { cantidad: '12.00' }), persona('d')],
    );

    expect(quienes(resultado.retiradas)).toEqual(['b', 'c']);
    expect(quienes(resultado.agregadas)).toEqual(['b', 'd']);
  });

  it('un precio que ya se puede pagar es un cambio, salvo para quien ya está en una planilla', () => {
    const pendiente = persona('a', { precio: null, precioPendiente: true });

    expect(quienes(comparar([pendiente], [persona('a')]).agregadas)).toEqual(['a']);
    expect(comparar([pendiente], [persona('a')], ['a']).agregadas).toEqual([]);
  });

  it('dice a quién de una planilla se quiso cambiar o quitar', () => {
    const resultado = comparar(
      [persona('a'), persona('b'), persona('c')],
      [persona('a', { cantidad: '1' }), persona('c')],
      ['a', 'b', 'c'],
    );

    expect(resultado.tomadas).toEqual(['a', 'b']);
  });
});
