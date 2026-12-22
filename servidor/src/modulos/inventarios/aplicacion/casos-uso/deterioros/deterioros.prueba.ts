import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  CantidadEvaluadaDistintaDeLaExistencia,
  DeterioroMayorQueElValor,
  DeterioroPosteriorVigente,
  DeterioroSinVisionCompleta,
  ReversionMayorQueLaEstimacion,
} from '../../../dominio/errores-de-deterioro.js';
import {
  DocumentoInvalido,
  DocumentoYaAnulado,
  ElementoInactivo,
  FechaAnteriorAlInicio,
  MesCerrado,
} from '../../../dominio/errores-de-kardex.js';
import { ListarDeterioros, ObtenerDeterioro } from './obtener-y-listar-deterioros.js';
import { ARTICULO_EVALUADO, EscenarioDeDeterioros, VISTA_COMPLETA } from '../../../pruebas/dobles-de-deterioros.js';

let e: EscenarioDeDeterioros;

beforeEach(() => {
  e = new EscenarioDeDeterioros();
});

describe('RegistrarDeterioro', () => {
  it('sin monto propone valor del kardex menos cantidad por VNR', async () => {
    const dto = await e.registrar();

    expect(dto).toMatchObject({ numero: 1, clase: 'deterioro', monto: '250.00', estado: 'vigente' });
    expect(dto.estimacionVigente).toBe('250.00');
    expect(e.publicador.nombres()).toEqual(['inventarios.deterioro_registrado']);
    expect(e.publicador.publicados[0]!.datos).toMatchObject({ montoCentavos: 25_000, noDeducible: true });
  });

  it('una segunda evaluación registra solo la diferencia, y una reversión cuando sobra', async () => {
    await e.registrar();

    const mas = await e.registrar({ fecha: '2026-11-30', valorNetoRealizableUnitario: '6.000000' });
    const menos = await e.registrar({ fecha: '2026-11-30', valorNetoRealizableUnitario: '9.500000' });

    expect(mas).toMatchObject({ clase: 'deterioro', monto: '150.00', estimacionVigente: '400.00' });
    expect(menos).toMatchObject({ clase: 'reversion', monto: '350.00', estimacionVigente: '50.00' });
    expect(e.publicador.nombres()).toContain('inventarios.deterioro_revertido');
  });

  it('con monto exige la clase y respeta los límites de la estimación', async () => {
    await expect(e.registrar({ monto: '10.00' })).rejects.toThrow(DocumentoInvalido);
    await expect(e.registrar({ monto: '1000.01', clase: 'deterioro' })).rejects.toThrow(DeterioroMayorQueElValor);
    await expect(e.registrar({ monto: '0.01', clase: 'reversion' })).rejects.toThrow(ReversionMayorQueLaEstimacion);
    await expect(e.registrar({ monto: '1000.00', clase: 'deterioro' })).resolves.toMatchObject({ monto: '1000.00' });
  });

  it('rechaza una clase que contradice lo que propone el cálculo y una estimación ya al día', async () => {
    await expect(e.registrar({ clase: 'reversion' })).rejects.toThrow(DocumentoInvalido);
    await e.registrar();
    await expect(e.registrar({ fecha: '2026-11-30' })).rejects.toThrow(DocumentoInvalido);
  });

  it('exige el último día de un mes que ya empezó, dentro de la carga y en un mes abierto', async () => {
    await expect(e.registrar({ fecha: '2026-10-15' })).rejects.toThrow(DocumentoInvalido);
    await expect(e.registrar({ fecha: '2026-12-31' })).rejects.toThrow(DocumentoInvalido);
    await expect(e.registrar({ fecha: '2025-12-31' })).rejects.toThrow(FechaAnteriorAlInicio);
    e.cierres.cerrados.push('2026-10-01');
    await expect(e.registrar({ fecha: '2026-10-31' })).rejects.toThrow(MesCerrado);
    await expect(e.registrar({ fecha: '2026-11-30' })).resolves.toBeDefined();
  });

  it('rechaza artículo inexistente o inactivo, y datos sin sentido', async () => {
    await expect(e.registrar({ articuloId: 'otro' })).rejects.toThrow(RecursoNoEncontrado);
    e.repositorio.articulos.set(ARTICULO_EVALUADO, {
      id: ARTICULO_EVALUADO,
      nombre: 'Aceite',
      activo: false,
      tipoDeInventario: 'mercaderia',
    });
    await expect(e.registrar()).rejects.toThrow(ElementoInactivo);
    e.repositorio.articulos.get(ARTICULO_EVALUADO)!.activo = true;
    await expect(e.registrar({ cantidadEvaluada: '-1.0000' })).rejects.toThrow(DocumentoInvalido);
    await expect(e.registrar({ motivo: '  ' })).rejects.toThrow(DocumentoInvalido);
  });

  it('toma el candado del artículo antes de calcular', async () => {
    await e.registrar();

    expect(e.repositorio.bloqueados).toEqual([ARTICULO_EVALUADO]);
  });
});

describe('RegistrarDeterioro: sin existencia', () => {
  it('revierte lo estimado con cantidad cero, y con el artículo inactivo, pero no estima', async () => {
    await e.registrar();
    e.repositorio.existencia = 0n;
    e.repositorio.valorDelKardex = 0n;
    e.repositorio.articulos.get(ARTICULO_EVALUADO)!.activo = false;
    const cero = { cantidadEvaluada: '0.0000', valorNetoRealizableUnitario: '0.000000' };

    await expect(e.registrar({ ...cero, monto: '10.00', clase: 'deterioro' })).rejects.toThrow(ElementoInactivo);
    const reversion = await e.registrar({ fecha: '2026-11-30', ...cero });

    expect(reversion).toMatchObject({ clase: 'reversion', monto: '250.00', cantidadEvaluada: '0.0000' });
    expect(reversion.estimacionVigente).toBe('0.00');
  });
});

describe('RegistrarDeterioro: existencia, fechas y visión', () => {
  it('la cantidad evaluada debe ser toda la existencia de la empresa a la fecha', async () => {
    await expect(e.registrar({ cantidadEvaluada: '10.0000', valorNetoRealizableUnitario: '2.000000' })).rejects.toThrow(
      CantidadEvaluadaDistintaDeLaExistencia,
    );
    await expect(
      e.registrar({ cantidadEvaluada: '1000.0000', valorNetoRealizableUnitario: '1.000000' }),
    ).rejects.toThrow(CantidadEvaluadaDistintaDeLaExistencia);
    e.repositorio.existencia = 0n;
    await expect(e.registrar({ monto: '10.00', clase: 'deterioro' })).rejects.toThrow(
      CantidadEvaluadaDistintaDeLaExistencia,
    );
  });

  it('no registra en una fecha anterior a deterioros vigentes, y la estimación es la de esa fecha', async () => {
    await e.registrar({ fecha: '2026-10-31' });
    const noviembre = await e.registrar({ fecha: '2026-11-30', valorNetoRealizableUnitario: '6.000000' });

    await expect(e.registrar({ fecha: '2026-09-30' })).rejects.toThrow(DeterioroPosteriorVigente);
    expect(noviembre.estimacionVigente).toBe('400.00');
    await e.anular(noviembre.id);
    await expect(e.registrar({ fecha: '2026-10-31', valorNetoRealizableUnitario: '6.000000' })).resolves.toMatchObject({
      clase: 'deterioro',
      monto: '150.00',
    });
  });

  it('exige ver todas las bodegas y los costos, antes de tocar nada', async () => {
    await expect(e.registrar({}, { verCostos: false, veTodasLasBodegas: true })).rejects.toThrow(
      DeterioroSinVisionCompleta,
    );
    await expect(e.registrar({}, { verCostos: true, veTodasLasBodegas: false })).rejects.toThrow(
      DeterioroSinVisionCompleta,
    );
    expect(e.repositorio.guardados.size).toBe(0);
  });
});

describe('Lectura sin costos.ver', () => {
  it('lista y obtiene sin monto, VNR ni estimación', async () => {
    const { id } = await e.registrar();
    const sinCostos = { verCostos: false, veTodasLasBodegas: false };

    const [lista] = await new ListarDeterioros(e.dependencias).ejecutar(e.operador, {}, sinCostos);
    const uno = await new ObtenerDeterioro(e.dependencias).ejecutar(e.operador, id, sinCostos);
    const conCostos = await new ObtenerDeterioro(e.dependencias).ejecutar(e.operador, id, VISTA_COMPLETA);

    for (const dto of [lista!, uno]) {
      expect(dto).toMatchObject({ monto: null, valorNetoRealizableUnitario: null, cantidadEvaluada: null });
      expect(dto).not.toHaveProperty('estimacionVigente');
    }
    expect(conCostos.monto).toBe('250.00');
  });

  it('sin alcance a todas las bodegas no lleva la existencia de la empresa', async () => {
    const { id } = await e.registrar();
    const vista = { verCostos: true, veTodasLasBodegas: false };

    const [lista] = await new ListarDeterioros(e.dependencias).ejecutar(e.operador, {}, vista);
    const uno = await new ObtenerDeterioro(e.dependencias).ejecutar(e.operador, id, vista);

    for (const dto of [lista!, uno]) {
      expect(dto).toMatchObject({ cantidadEvaluada: null, monto: null, valorNetoRealizableUnitario: null });
      expect(dto).not.toHaveProperty('estimacionVigente');
    }
  });
});

describe('AnularDeterioro', () => {
  it('exige la visión completa y que no haya deterioros vigentes posteriores', async () => {
    const octubre = await e.registrar();
    await expect(e.anular(octubre.id, 'x', { verCostos: false, veTodasLasBodegas: true })).rejects.toThrow(
      DeterioroSinVisionCompleta,
    );
    await e.registrar({ fecha: '2026-11-30', valorNetoRealizableUnitario: '6.000000' });

    await expect(e.anular(octubre.id)).rejects.toThrow(DeterioroPosteriorVigente);
  });

  it('anula con motivo, audita lo anterior y publica el evento', async () => {
    const { id } = await e.registrar();

    const anulado = await e.anular(id);

    expect(anulado).toMatchObject({
      estado: 'anulado',
      estimacionVigente: '0.00',
      motivoDeAnulacion: 'Se registró por error',
    });
    expect(e.auditoria.acciones()).toEqual(['inventarios.deterioros:anular']);
    expect(e.auditoria.entradas[0]!.anterior).toMatchObject({ id, estado: 'vigente', monto: '250.00' });
    expect(e.publicador.nombres()).toEqual(['inventarios.deterioro_registrado', 'inventarios.deterioro_anulado']);
    await expect(e.anular(id)).rejects.toThrow(DocumentoYaAnulado);
  });

  it('no anula un deterioro si ya se revirtió, ni un mes cerrado, ni sin motivo', async () => {
    const deterioro = await e.registrar();
    await e.registrar({ valorNetoRealizableUnitario: '9.500000' });

    await expect(e.anular(deterioro.id)).rejects.toThrow(ReversionMayorQueLaEstimacion);
    e.cierres.cerrados.push('2026-10-01');
    await expect(e.anular(deterioro.id)).rejects.toThrow(MesCerrado);
    await expect(e.anular(deterioro.id, ' ')).rejects.toThrow(DocumentoInvalido);
    await expect(e.anular('no-existe')).rejects.toThrow(RecursoNoEncontrado);
  });

  it('no anula una reversión si el valor del kardex ya no alcanza', async () => {
    await e.registrar();
    const reversion = await e.registrar({ fecha: '2026-11-30', valorNetoRealizableUnitario: '9.500000' });
    e.repositorio.valorDelKardex = 10_000n;

    await expect(e.anular(reversion.id)).rejects.toThrow(DeterioroMayorQueElValor);
  });
});
