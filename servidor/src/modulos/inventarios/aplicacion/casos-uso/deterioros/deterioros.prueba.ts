import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { DeterioroMayorQueElValor, ReversionMayorQueLaEstimacion } from '../../../dominio/errores-de-deterioro.js';
import {
  DocumentoInvalido,
  DocumentoYaAnulado,
  ElementoInactivo,
  FechaAnteriorAlInicio,
  MesCerrado,
} from '../../../dominio/errores-de-kardex.js';
import { ARTICULO_EVALUADO, EscenarioDeDeterioros } from '../../../pruebas/dobles-de-deterioros.js';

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
    e.repositorio.articulos.set(ARTICULO_EVALUADO, { id: ARTICULO_EVALUADO, nombre: 'Aceite', activo: false });
    await expect(e.registrar()).rejects.toThrow(ElementoInactivo);
    e.repositorio.articulos.get(ARTICULO_EVALUADO)!.activo = true;
    await expect(e.registrar({ cantidadEvaluada: '0.0000' })).rejects.toThrow(DocumentoInvalido);
    await expect(e.registrar({ motivo: '  ' })).rejects.toThrow(DocumentoInvalido);
  });

  it('toma el candado del artículo antes de calcular', async () => {
    await e.registrar();

    expect(e.repositorio.bloqueados).toEqual([ARTICULO_EVALUADO]);
  });
});

describe('AnularDeterioro', () => {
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
    await e.registrar({ fecha: '2026-11-30', valorNetoRealizableUnitario: '9.500000' });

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
