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
function reabrirCon(liquidaciones: EventoConEstado[], reapertura: Reapertura = {}) {
  const { fecha = '2026-03-05', anulacionEnBancos = null, armada = null } = reapertura;
  const pendientes = { conDato: () => Promise.resolve(liquidaciones) };
  const origen = { modulo: RECURSO_DE_LIQUIDACIONES_DE_ANTICIPOS, documentoId: 'a' };
  const dependencias = { pendientes } as unknown as DependenciasDeHechos;
  const contexto = { fechaDeInicio: '2026-02-01', aperturaArmadaEn: armada } as ContextoDeReglas;
  const datos = { fecha, anulacionEnBancos };
  return porRevertirAMano(dependencias, { origen, evento: evento(10, datos) }, contexto);
}

interface Reapertura {
  fecha?: string;
  anulacionEnBancos?: 'sin_inverso' | 'con_inverso' | null;
  /** Cuándo se armó la apertura; la reapertura ocurre el 05/03 a mediodía. */
  armada?: Date | null;
}

const recogida: EventoConEstado = { ...liquidacion(5, 'renta_del_trabajo'), estado: 'anterior_al_inicio' };

describe('reabrir un anticipo cuya liquidación no se registra sola', () => {
  it('deja el aviso, se haya marcado como resuelta o no', async () => {
    for (const resuelta of [true, false]) {
      const generado = await reabrirCon([liquidacion(5, 'renta_del_trabajo', resuelta)]);

      expect(generado).toMatchObject({ estado: 'con_error', errorCodigo: 'sin_regla_contable' });
      expect(generado!.detalle).toContain('Si hizo una partida a mano, revérsela');
    }
  });

  it('si la apertura armada ya incluía la liquidación, pide la partida que la quite', async () => {
    const armada = new Date('2026-03-01T12:00:00Z');

    for (const fecha of ['2026-03-05', '2026-01-25']) {
      const generado = await reabrirCon([recogida], { fecha, armada });

      expect(generado).toMatchObject({ estado: 'con_error', errorCodigo: 'sin_regla_contable' });
      expect(generado!.detalle).toContain('La apertura ya incluía la liquidación');
    }
  });

  it('reabierta antes de armar no pide nada, porque la apertura ya trae el anticipo por liquidar', async () => {
    for (const armada of [null, new Date('2026-03-10T12:00:00Z')]) {
      expect(await reabrirCon([recogida], { armada })).toBeNull();
      expect(await reabrirCon([recogida], { armada, anulacionEnBancos: 'sin_inverso' })).toBeNull();
      expect(
        await reabrirCon([recogida], { armada, anulacionEnBancos: 'con_inverso', fecha: '2026-01-25' }),
      ).toBeNull();
    }
  });

  it('con el inverso en Bancos desde el inicio y antes de armar, pide quitar solo el movimiento del banco', async () => {
    const generado = await reabrirCon([recogida], { anulacionEnBancos: 'con_inverso' });

    expect(generado).toMatchObject({ estado: 'con_error', errorCodigo: 'sin_regla_contable' });
    expect(generado!.detalle).toContain('quite solo ese movimiento del banco');
  });

  it('mira solo la última liquidación anterior a la reapertura', async () => {
    const conPartida = liquidacion(7, 'cobrar');

    expect(await reabrirCon([liquidacion(5, 'renta_del_trabajo', true), conPartida])).toBeNull();
    expect(await reabrirCon([conPartida, liquidacion(12, 'renta_del_trabajo')])).toBeNull();
    expect(await reabrirCon([])).toBeNull();
  });
});
