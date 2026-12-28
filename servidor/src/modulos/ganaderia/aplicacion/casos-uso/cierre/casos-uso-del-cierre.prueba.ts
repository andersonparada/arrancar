import { describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  operadorDePrueba,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { FechaDeCierreInvalida, MotivoDeReaperturaInvalido } from '../../../dominio/errores-de-cierre.js';
import { CierresEnMemoria } from '../../../pruebas/dobles-de-cierre.js';
import { CerrarGanaderia } from './cerrar-ganaderia.js';
import { ConsultarCierre } from './consultar-cierre.js';
import { ReabrirGanaderia } from './reabrir-ganaderia.js';

const operador = operadorDePrueba();

function escenario() {
  const cierres = new CierresEnMemoria();
  const auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    cierres,
    auditoria,
    reloj: new RelojFijo('2026-12-09'),
  };
  return {
    auditoria,
    consultar: new ConsultarCierre({ ...dependencias, inicio: { fecha: async () => '2026-12-01' } }),
    cerrar: new CerrarGanaderia(dependencias),
    reabrir: new ReabrirGanaderia(dependencias),
  };
}

describe('cerrar y reabrir Ganadería', () => {
  it('al consultar dice desde cuándo registra la empresa', async () => {
    const e = escenario();
    expect(await e.consultar.ejecutar(operadorDePrueba())).toMatchObject({ fechaDeInicio: '2026-12-01' });
  });

  it('sin cierres, la fecha vigente es nula', async () => {
    const e = escenario();

    expect(await e.consultar.ejecutar(operador)).toMatchObject({ cerradoHasta: null, historial: [] });
  });

  it('cierra, deja el historial con lo más reciente primero y audita cada cierre', async () => {
    const e = escenario();
    await e.cerrar.ejecutar(operador, { fecha: '2026-06-30' });

    const estado = await e.cerrar.ejecutar(operador, { fecha: '2026-11-30' });

    expect(estado.cerradoHasta).toBe('2026-11-30');
    expect(estado.historial.map((fila) => fila.cerradoHasta)).toEqual(['2026-11-30', '2026-06-30']);
    expect(e.auditoria.acciones()).toEqual(['ganaderia.periodos:cerrar', 'ganaderia.periodos:cerrar']);
    expect(e.auditoria.entradas[1]).toMatchObject({ anterior: { cerradoHasta: '2026-06-30' } });
  });

  it('no cierra hasta una fecha futura ni hacia atrás', async () => {
    const e = escenario();
    await e.cerrar.ejecutar(operador, { fecha: '2026-06-30' });

    await expect(e.cerrar.ejecutar(operador, { fecha: '2026-12-10' })).rejects.toThrow(FechaDeCierreInvalida);
    await expect(e.cerrar.ejecutar(operador, { fecha: '2026-06-30' })).rejects.toThrow(FechaDeCierreInvalida);
  });

  it('reabre con motivo, mueve la fecha hacia atrás y audita `reabrir` con el cierre de antes', async () => {
    const e = escenario();
    await e.cerrar.ejecutar(operador, { fecha: '2026-11-30' });

    const estado = await e.reabrir.ejecutar(operador, { fecha: '2026-06-30', motivo: 'Corregir un parto mal fechado' });

    expect(estado).toMatchObject({
      cerradoHasta: '2026-06-30',
      historial: [{ accion: 'reabrir' }, { accion: 'cerrar' }],
    });
    expect(e.auditoria.entradas.at(-1)).toMatchObject({
      recurso: 'ganaderia.periodos',
      accion: 'reabrir',
      motivo: 'Corregir un parto mal fechado',
      anterior: { cerradoHasta: '2026-11-30' },
    });
  });

  it('reabrir exige un cierre, una fecha anterior y un motivo de 10 a 300 caracteres', async () => {
    const e = escenario();
    await expect(
      e.reabrir.ejecutar(operador, { fecha: '2026-06-30', motivo: 'Corregir un parto mal fechado' }),
    ).rejects.toThrow(FechaDeCierreInvalida);
    await e.cerrar.ejecutar(operador, { fecha: '2026-11-30' });

    await expect(e.reabrir.ejecutar(operador, { fecha: '2026-11-30', motivo: 'Corregir un parto' })).rejects.toThrow(
      FechaDeCierreInvalida,
    );
    await expect(e.reabrir.ejecutar(operador, { fecha: '2026-06-30', motivo: 'corto' })).rejects.toThrow(
      MotivoDeReaperturaInvalido,
    );
  });
});
