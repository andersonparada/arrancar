import { beforeEach, describe, expect, it } from 'vitest';
import { armarEscenarioDeHechos, eventoRegistrado, operador } from '../../../pruebas/escenario-de-hechos.soporte.js';
import { ResolverHecho } from './resolver-hecho.js';

/** Qué pasa al anular o corregir algo que ya estaba en la apertura (CT-ORI-h). El escenario inicia el 01/01/2026. */

type Escenario = Awaited<ReturnType<typeof armarEscenarioDeHechos>>;
let e: Escenario;

const CODIGO = 'anulacion_de_lo_recogido_por_revisar';

beforeEach(async () => {
  e = await armarEscenarioDeHechos();
  e.enlaces.enlazar('cuenta_bancaria', e.banco.id, 'banco-1');
  e.enlaces.enlazar('concepto_bancario', e.cuentasDeHechos.gasto.id, 'concepto-1');
});

const armar = async (fecha: string, modulos = ['bancos']) =>
  (await e.inicios.obtener())!.marcarIniciada({ en: new Date(fecha), por: 'u', modulos });

const concepto = { conceptoId: 'concepto-1', claveDeSistema: null, actividadDeFlujo: 'operacion' };

const nota = (cambios: Record<string, unknown> = {}) => ({
  empresaId: 'e',
  movimientoId: 'mov-1',
  cuentaBancariaId: 'banco-1',
  tipo: 'debito',
  fecha: '2025-12-10',
  montoCentavos: 120_000,
  conceptos: [{ ...concepto, montoCentavos: 120_000 }],
  marcadoParaCuentasPorPagar: false,
  interesBrutoCentavos: null,
  isrRetenidoCentavos: null,
  beneficiario: null,
  numero: 5,
  chequeId: null,
  transferenciaId: null,
  ...cambios,
});

const registrada = () => eventoRegistrado('bancos.movimiento_registrado', nota());

const anulada = (fecha: string) =>
  eventoRegistrado('bancos.movimiento_anulado', {
    ...{ movimientoId: 'mov-1', forma: 'con_inverso', fecha },
    fechaOriginal: '2025-12-10',
  });

/** La nota queda en la apertura: se registró y se procesó antes de armarla. */
async function recogida(armada: string | null = '2026-01-20') {
  await e.avisar(registrada());
  if (armada) await armar(armada);
}

describe('anular lo recogido sin saber dónde quedó', () => {
  it('queda con error y a la vista, con el monto, sin asentar nada; marcarlo resuelto lo audita', async () => {
    await recogida(null);
    // Bancos no informó al armar: ninguna línea va a una cuenta que la apertura haya traído.
    await armar('2026-01-20', []);
    const baja = anulada('2026-03-05');

    await e.avisar(baja);

    expect(e.hechos.de(baja.id)).toMatchObject({ estado: 'con_error', errorCodigo: CODIGO });
    expect(e.hechos.de(baja.id)!.errorDetalle).toContain('por Q1200.00, que ya estaba en la apertura');
    expect(e.partidasAutomaticas()).toHaveLength(0);
    const resolver = new ResolverHecho(e.dependencias);
    await resolver.ejecutar(operador, { eventoId: baja.id, motivo: 'Partida 12' });
    expect(e.hechos.de(baja.id)).toMatchObject({ estado: 'sin_partida' });
  });

  it('antes del inicio y antes de armar no sale: la apertura ya no lo trae', async () => {
    await e.avisar(registrada());
    const baja = { ...anulada('2025-12-20'), ocurridoEn: new Date('2025-12-20T12:00:00Z') };
    await armar('2027-01-01');

    await e.avisar(baja);

    expect(e.hechos.de(baja.id)).toMatchObject({ estado: 'anterior_al_inicio' });
  });

  it('sin la apertura armada queda pendiente, con su razón, y el reproceso no la cuenta', async () => {
    await recogida(null);
    const baja = anulada('2026-03-05');

    await e.avisar(baja);

    expect(e.hechos.de(baja.id)).toMatchObject({
      estado: 'pendiente',
      errorDetalle: 'Se contabilizará al armar la apertura.',
    });
    expect(await e.reprocesar()).toMatchObject({ revisados: 0 });
  });

  it('una nota corregida cuando Bancos no informó al armar queda por revisar', async () => {
    await recogida(null);
    await armar('2026-01-20', []);
    const corregida = eventoRegistrado('bancos.movimiento_corregido', {
      antes: nota(),
      despues: nota({ montoCentavos: 150_000, conceptos: [{ ...concepto, montoCentavos: 150_000 }] }),
    });

    await e.avisar(corregida);

    expect(e.hechos.de(corregida.id)).toMatchObject({ estado: 'con_error', errorCodigo: CODIGO });
    expect(e.partidasAutomaticas()).toHaveLength(0);
  });
});
