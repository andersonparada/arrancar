import { describe, expect, it } from 'vitest';
import {
  datosDeEntrada,
  datosDeSalida,
  entradaNueva,
  erroresDeEntrada,
  erroresDeSalida,
  esDonacion,
  salidaNueva,
} from './edicion-de-documento';

describe('entrada manual', () => {
  it('abre con la fecha de hoy y un renglón vacío', () => {
    const entrada = entradaNueva('2026-11-23');
    expect(entrada.fecha).toBe('2026-11-23');
    expect(entrada.renglones).toHaveLength(1);
  });

  it('pide bodega, causa y soporte con el mensaje de qué hacer', () => {
    const errores = erroresDeEntrada(entradaNueva('2026-11-23'));
    expect(Object.keys(errores).sort()).toEqual(['bodegaId', 'causa', 'soporte']);
    expect(errores.soporte).toMatch(/acta, boleta o número/);
  });

  it('manda lo vacío como null y recorta el soporte', () => {
    const entrada = { ...entradaNueva('2026-11-23'), bodegaId: 'b1', causa: 'aporte' as const, soporte: ' Acta 5 ' };
    expect(datosDeEntrada(entrada)).toMatchObject({ bodegaId: 'b1', soporte: 'Acta 5', observaciones: null });
  });

  it('reconoce la donación para avisar del valor razonable', () => {
    expect(esDonacion({ ...entradaNueva(), causa: 'donacion_recibida' })).toBe(true);
    expect(esDonacion(entradaNueva())).toBe(false);
  });
});

describe('salida por consumo', () => {
  it('el destino por omisión es gasto y exige su concepto', () => {
    const salida = salidaNueva('2026-11-23');
    expect(salida.destino).toBe('gasto');
    expect(erroresDeSalida(salida)).toMatchObject({
      bodegaId: expect.any(String),
      conceptoDeGastoId: expect.any(String),
    });
  });

  it('con el Libro de compras apagado el destino es consumo interno, sin concepto de gasto', () => {
    const salida = { ...salidaNueva('2026-11-23', false), bodegaId: 'b1', conceptoDeGastoId: 'viejo' };
    expect(salida.destino).toBe('consumo_interno');
    expect(erroresDeSalida(salida)).toEqual({});
    expect(datosDeSalida(salida)).toMatchObject({ destino: 'consumo_interno', conceptoDeGastoId: null });
  });

  it('a obra o uso propio pide el activo y no manda concepto de gasto', () => {
    const obra = { ...salidaNueva(), bodegaId: 'b1', destino: 'obra_de_activo_fijo' as const, conceptoDeGastoId: 'c1' };
    obra.usoDeLaObra = 'material_de_obra';

    expect(erroresDeSalida(obra)).toEqual({ activoFijoId: 'Elija el activo al que va la salida.' });
    expect(datosDeSalida({ ...obra, activoFijoId: 'af1' })).toMatchObject({
      conceptoDeGastoId: null,
      activoFijoId: 'af1',
      usoDeLaObra: 'material_de_obra',
    });
  });

  it('a obra pide decir si es material de obra o mercadería para uso propio, y solo lo manda con ese destino (U-6)', () => {
    const obra = { ...salidaNueva(), bodegaId: 'b1', destino: 'obra_de_activo_fijo' as const, activoFijoId: 'af1' };

    expect(erroresDeSalida({ ...obra, usoDeLaObra: null })).toEqual({
      usoDeLaObra: 'Diga si lo que sale es material de obra o mercadería para uso propio.',
    });
    expect(datosDeSalida({ ...obra, usoDeLaObra: 'mercaderia_para_uso_propio' }).usoDeLaObra).toBe(
      'mercaderia_para_uso_propio',
    );
    expect(datosDeSalida({ ...salidaNueva(), destino: 'gasto' }).usoDeLaObra).toBeNull();
  });

  it('la salida nueva empieza sin elegir el uso de la obra si la configuración lo exige, y sin exigirlo no lo pide', () => {
    expect(salidaNueva().usoDeLaObra).toBeNull();
    expect(salidaNueva('2026-01-01', true, false).usoDeLaObra).toBe('material_de_obra');
    const obra = { ...salidaNueva(), bodegaId: 'b1', destino: 'obra_de_activo_fijo' as const, activoFijoId: 'af1' };
    expect(erroresDeSalida(obra)).toHaveProperty('usoDeLaObra');
    expect(erroresDeSalida(obra, false)).toEqual({});
  });

  it('a mantenimiento pide el activo y el concepto de gasto', () => {
    const mantenimiento = { ...salidaNueva(), bodegaId: 'b1', destino: 'mantenimiento_de_activo_fijo' as const };

    expect(Object.keys(erroresDeSalida(mantenimiento))).toEqual(['conceptoDeGastoId', 'activoFijoId']);
    const completa = { ...mantenimiento, conceptoDeGastoId: 'c1', activoFijoId: 'af1' };
    expect(datosDeSalida(completa)).toMatchObject({ conceptoDeGastoId: 'c1', activoFijoId: 'af1' });
  });

  it('a gasto no manda el activo aunque haya quedado escrito', () => {
    const salida = { ...salidaNueva(), bodegaId: 'b1', conceptoDeGastoId: 'c1', activoFijoId: 'af1' };

    expect(datosDeSalida(salida).activoFijoId).toBeNull();
  });

  it('no manda costos en los renglones', () => {
    const salida = { ...salidaNueva(), bodegaId: 'b1', conceptoDeGastoId: 'c1' };
    salida.renglones[0] = { ...salida.renglones[0]!, articuloId: 'a1', cantidad: '2', costoTotal: '99' };
    expect(datosDeSalida(salida).renglones[0]?.costoTotal).toBeNull();
    expect(erroresDeSalida(salida)).toEqual({});
  });
});
