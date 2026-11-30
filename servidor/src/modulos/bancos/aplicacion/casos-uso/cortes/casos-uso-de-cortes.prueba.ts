import { beforeEach, describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { CorteConConciliacion, CorteRepetidoEnElMes, CuentaNoEsTarjeta } from '../../../dominio/errores-de-cortes.js';
import { CortesEnMemoria } from '../../../pruebas/dobles-de-cortes.js';
import { MovimientosEnMemoria } from '../../../pruebas/dobles-de-movimientos.js';
import type { SolicitudDeCorte } from '../../dto/corte-de-tarjeta.dto.js';
import { CorregirCorte } from './corregir-corte.js';
import { ListarCortes } from './consultar-cortes.js';
import { EliminarCorte } from './eliminar-corte.js';
import { RegistrarCorte } from './registrar-corte.js';

const operador = operadorDePrueba();
const TARJETA = '00000000-0000-4000-8000-0000000000a1';
const DEPOSITO = '00000000-0000-4000-8000-0000000000a2';

let auditoria: AuditoriaEnMemoria;
let cortes: CortesEnMemoria;
let registrar: RegistrarCorte;
let corregir: CorregirCorte;
let eliminar: EliminarCorte;
let listar: ListarCortes;

const solicitud = (cambios: Partial<SolicitudDeCorte> = {}): SolicitudDeCorte => ({
  fechaDeCorte: '2026-02-14',
  fechaLimiteDePago: '2026-03-06',
  saldoAlCorte: '1500.00',
  ...cambios,
});

beforeEach(() => {
  const movimientos = new MovimientosEnMemoria();
  movimientos.tarjetas.set(TARJETA, null);
  auditoria = new AuditoriaEnMemoria();
  cortes = new CortesEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria,
    cortes,
    consultasMovimientos: movimientos,
  };
  registrar = new RegistrarCorte(dependencias);
  corregir = new CorregirCorte(dependencias);
  eliminar = new EliminarCorte(dependencias);
  listar = new ListarCortes(dependencias);
});

describe('los cortes de una tarjeta', () => {
  it('se registran y se listan del más reciente al más antiguo', async () => {
    await registrar.ejecutar(operador, { cuentaBancariaId: TARJETA, corte: solicitud() });
    await registrar.ejecutar(operador, {
      cuentaBancariaId: TARJETA,
      corte: solicitud({ fechaDeCorte: '2026-03-14', fechaLimiteDePago: '2026-04-03' }),
    });

    const lista = await listar.ejecutar(operador, TARJETA);

    expect(lista.map((c) => c.fechaDeCorte)).toEqual(['2026-03-14', '2026-02-14']);
    expect(lista[0]).toMatchObject({ pagoMinimo: null, conciliacionId: null });
  });

  it('solo una tarjeta tiene cortes', async () => {
    await expect(registrar.ejecutar(operador, { cuentaBancariaId: DEPOSITO, corte: solicitud() })).rejects.toThrow(
      CuentaNoEsTarjeta,
    );
  });

  it('dos cortes en el mismo mes se rechazan, también al corregir la fecha', async () => {
    await registrar.ejecutar(operador, { cuentaBancariaId: TARJETA, corte: solicitud() });
    const marzo = await registrar.ejecutar(operador, {
      cuentaBancariaId: TARJETA,
      corte: solicitud({ fechaDeCorte: '2026-03-14', fechaLimiteDePago: '2026-04-03' }),
    });

    await expect(
      registrar.ejecutar(operador, { cuentaBancariaId: TARJETA, corte: solicitud({ fechaDeCorte: '2026-02-27' }) }),
    ).rejects.toThrow(CorteRepetidoEnElMes);
    await expect(
      corregir.ejecutar(operador, {
        corteId: marzo.id,
        corte: solicitud({ fechaDeCorte: '2026-02-20', fechaLimiteDePago: '2026-03-10' }),
      }),
    ).rejects.toThrow(CorteRepetidoEnElMes);
  });

  it('corregir un corte no choca consigo mismo', async () => {
    const corte = await registrar.ejecutar(operador, { cuentaBancariaId: TARJETA, corte: solicitud() });

    const corregido = await corregir.ejecutar(operador, {
      corteId: corte.id,
      corte: solicitud({ fechaDeCorte: '2026-02-20', fechaLimiteDePago: '2026-03-12', pagoMinimo: '150.00' }),
    });

    expect(corregido).toMatchObject({ fechaDeCorte: '2026-02-20', pagoMinimo: '150.00' });
  });

  it('corregir deja en la auditoría el corte como estaba', async () => {
    const corte = await registrar.ejecutar(operador, { cuentaBancariaId: TARJETA, corte: solicitud() });

    await corregir.ejecutar(operador, { corteId: corte.id, corte: solicitud({ saldoAlCorte: '15000.00' }) });

    expect(auditoria.entradas).toEqual([
      expect.objectContaining({
        recurso: 'bancos.cortes-de-tarjeta',
        accion: 'corregir',
        registroId: corte.id,
        anterior: expect.objectContaining({ saldoAlCorte: '1500.00' }),
      }),
    ]);
  });

  it('eliminar deja en la auditoría el corte como estaba y el motivo', async () => {
    const corte = await registrar.ejecutar(operador, { cuentaBancariaId: TARJETA, corte: solicitud() });

    await eliminar.ejecutar(operador, { corteId: corte.id, motivo: 'Tarjeta equivocada' });

    expect(auditoria.entradas).toEqual([
      expect.objectContaining({
        recurso: 'bancos.cortes-de-tarjeta',
        accion: 'eliminar',
        registroId: corte.id,
        motivo: 'Tarjeta equivocada',
        anterior: expect.objectContaining({ saldoAlCorte: '1500.00' }),
      }),
    ]);
    await expect(listar.ejecutar(operador, TARJETA)).resolves.toEqual([]);
  });

  it('un corte que no existe no se elimina', async () => {
    await expect(
      eliminar.ejecutar(operador, { corteId: '00000000-0000-4000-8000-0000000000ff', motivo: 'Prueba' }),
    ).rejects.toThrow(RecursoNoEncontrado);
  });

  it('con conciliación no se elimina ni cambia de fecha o saldo', async () => {
    const corte = await registrar.ejecutar(operador, { cuentaBancariaId: TARJETA, corte: solicitud() });
    cortes.conciliacionDe = async () => 'una-conciliacion';

    await expect(eliminar.ejecutar(operador, { corteId: corte.id, motivo: 'Prueba' })).rejects.toThrow(
      CorteConConciliacion,
    );
    await expect(
      corregir.ejecutar(operador, { corteId: corte.id, corte: solicitud({ saldoAlCorte: '1.00' }) }),
    ).rejects.toThrow(CorteConConciliacion);
    await expect(
      corregir.ejecutar(operador, { corteId: corte.id, corte: solicitud({ pagoMinimo: '10.00' }) }),
    ).resolves.toMatchObject({ pagoMinimo: '10.00' });
  });
});
