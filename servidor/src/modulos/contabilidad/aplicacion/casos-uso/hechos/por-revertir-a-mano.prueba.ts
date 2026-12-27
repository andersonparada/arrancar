import { describe, expect, it } from 'vitest';
import type { ContextoDeReglas, EventoParaRegla } from '../../../dominio/hechos/plan-de-hecho.js';
import { RECURSO_DE_LIQUIDACIONES_DE_ANTICIPOS } from '../../../dominio/hechos/reglas/cuentas-por-liquidar-liquidacion.js';
import type { EventoConEstado } from '../../puertos/puertos-de-hechos.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import { porRevertirAMano } from './por-revertir-a-mano.js';

const evento = (numero: number, datos: object): EventoParaRegla => ({
  id: `evento-${numero}`,
  numero,
  nombre: 'cuentas-por-liquidar.anticipo_liquidado',
  version: 1,
  datos,
  ocurridoEn: new Date('2026-03-05T12:00:00Z'),
});

const liquidacion = (numero: number, destinoDeNoLiquidado: string, resueltoAMano = false): EventoConEstado => ({
  evento: evento(numero, { destinoDeNoLiquidado, noLiquidadoCentavos: 500 }),
  estado: resueltoAMano ? 'sin_partida' : 'con_error',
  errorCodigo: null,
  resueltoAMano,
});

/** Reabre el anticipo (evento 10) con esas liquidaciones en el registro. */
function reabrirCon(liquidaciones: EventoConEstado[]) {
  const pendientes = { conDato: () => Promise.resolve(liquidaciones) };
  const origen = { modulo: RECURSO_DE_LIQUIDACIONES_DE_ANTICIPOS, documentoId: 'a' };
  const dependencias = { pendientes } as unknown as DependenciasDeHechos;
  return porRevertirAMano(dependencias, { origen, evento: evento(10, {}) }, {} as ContextoDeReglas);
}

describe('reabrir un anticipo cuya liquidación no se registra sola', () => {
  it('deja el aviso, se haya marcado como resuelta o no', async () => {
    for (const resuelta of [true, false]) {
      const generado = await reabrirCon([liquidacion(5, 'renta_del_trabajo', resuelta)]);

      expect(generado).toMatchObject({ estado: 'con_error', errorCodigo: 'sin_regla_contable' });
      expect(generado!.detalle).toContain('Si hizo una partida a mano, revérsela');
    }
  });

  it('mira solo la última liquidación anterior a la reapertura', async () => {
    const conPartida = liquidacion(7, 'cobrar');

    expect(await reabrirCon([liquidacion(5, 'renta_del_trabajo', true), conPartida])).toBeNull();
    expect(await reabrirCon([conPartida, liquidacion(12, 'renta_del_trabajo')])).toBeNull();
    expect(await reabrirCon([])).toBeNull();
  });
});
