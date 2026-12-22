import { beforeEach, describe, expect, it } from 'vitest';
import {
  armarEscenarioDeHechos,
  datosDeFactura,
  eventoRegistrado,
} from '../../../pruebas/escenario-de-hechos.soporte.js';

type Escenario = Awaited<ReturnType<typeof armarEscenarioDeHechos>>;
let e: Escenario;
let cuentas: Record<'enProceso' | 'otrosIngresos' | 'transitoria' | 'ivaNoAcreditable', string>;

beforeEach(async () => {
  e = await armarEscenarioDeHechos();
  const crear = async (codigo: string, nombre: string) => (await e.crearDetalle({ codigo, nombre })).id;
  cuentas = {
    enProceso: await crear('1.4', 'Cultivos en proceso'),
    otrosIngresos: await crear('1.6', 'Otros ingresos'),
    transitoria: await crear('1.8', 'Apertura por regularizar'),
    ivaNoAcreditable: await crear('1.9', 'IVA no acreditable'),
  };
  e.enlaces.enlazar('cultivos_en_proceso', cuentas.enProceso, 'maiz');
  e.enlaces.enlazar('otros_ingresos', cuentas.otrosIngresos);
  e.enlaces.enlazar('apertura_por_regularizar', cuentas.transitoria);
  e.enlaces.enlazar('iva_no_acreditable', cuentas.ivaNoAcreditable);
  e.enlaces.enlazar('cuenta_bancaria', e.banco.id, 'banco-1');
  e.enlaces.enlazar('concepto_bancario', e.cuentasDeHechos.gasto.id, 'concepto-1');
});

/** La apertura se armó antes o después de que ocurrieran los eventos (el 2026-05-04). */
const armarAperturaEn = async (fecha: string) =>
  (await e.inicios.obtener())!.marcarIniciada({ en: new Date(fecha), por: 'u' });

const factura = (cambios: Record<string, unknown> = {}) =>
  eventoRegistrado('libro-de-compras.documento_registrado', datosDeFactura(cambios), 2);

const nota = (cambios: Record<string, unknown> = {}) => ({
  empresaId: 'e',
  movimientoId: 'mov-1',
  cuentaBancariaId: 'banco-1',
  tipo: 'debito',
  fecha: '2026-03-10',
  montoCentavos: 112_000,
  conceptos: [
    { conceptoId: 'concepto-1', claveDeSistema: null, actividadDeFlujo: 'operacion', montoCentavos: 112_000 },
  ],
  marcadoParaCuentasPorPagar: false,
  interesBrutoCentavos: null,
  isrRetenidoCentavos: null,
  beneficiario: null,
  numero: 5,
  chequeId: null,
  transferenciaId: null,
  ...cambios,
});

const movimiento = (cambios?: Record<string, unknown>) =>
  eventoRegistrado('bancos.movimiento_registrado', nota(cambios));

const asignado = (cambios: Record<string, unknown> = {}) =>
  eventoRegistrado('cultivos.costo_asignado', {
    ...{ empresaId: 'e', localidadId: 'loc-1', cicloId: 'ciclo-1', cultivoId: 'maiz', claseDeCiclo: 'anual' },
    ...{ fecha: '2026-05-10', asignacionId: 'asig-1', origen: 'linea_de_compra', origenDocumentoId: 'doc-1' },
    ...{ conceptoDeGastoId: 'concepto-1', conceptoBancarioId: null, aBolsa: false },
    ...{ montoCentavos: 112_000, baseCentavos: 100_000, ivaNoAcreditableCentavos: 12_000 },
    ...cambios,
  });

const delMovimiento = (cambios: Record<string, unknown> = {}) =>
  asignado({
    ...{ origen: 'movimiento_bancario', origenDocumentoId: 'mov-1', conceptoDeGastoId: null },
    ...{ conceptoBancarioId: 'concepto-1', baseCentavos: 112_000, ivaNoAcreditableCentavos: 0 },
    ...cambios,
  });

/** El Haber (cuenta y monto) de la partida vigente del costo asignado. */
function haberDelCosto(): Array<[string, number]> {
  const vigentes = e
    .partidasAutomaticas()
    .filter((p) => p.instantanea().origenModulo === 'cultivos.asignaciones' && p.instantanea().reversaDeId === null);
  return vigentes[vigentes.length - 1]!.lineas.filter((l) => l.haber > 0).map((l) => [l.cuentaId, l.haber]);
}

/** Cierra diciembre de 2026: lo que llegue con fecha de ese mes queda con fecha del 2027-01-01. */
function cerrarDiciembreDe2026() {
  e.periodos.poner(2026, 12, 'cerrado');
}

const facturaAnteriorAlInicio = { fechaEmision: '2025-12-20', fechaDeEfecto: '2025-12-20' };

describe('costo asignado a un ciclo con un origen anterior al inicio', () => {
  it('una línea de compra anterior al inicio, registrada antes de armar la apertura y asignada después, va a la transitoria', async () => {
    await armarAperturaEn('2026-12-01');
    const compra = factura(facturaAnteriorAlInicio);
    const costo = asignado();

    await e.avisar(compra, costo);

    expect(e.hechos.de(compra.id)?.estado).toBe('anterior_al_inicio');
    expect(e.hechos.de(costo.id)?.estado).toBe('contabilizado');
    expect(haberDelCosto()).toEqual([[cuentas.transitoria, 112_000]]);
  });

  it('la misma línea registrada después de armar la apertura, en el mismo ejercicio, va al gasto y al IVA no acreditable', async () => {
    await armarAperturaEn('2000-01-01');

    await e.avisar(factura(facturaAnteriorAlInicio), asignado());

    expect(haberDelCosto()).toEqual([
      [e.cuentasDeHechos.gasto.id, 100_000],
      [cuentas.ivaNoAcreditable, 12_000],
    ]);
  });

  it('un movimiento de Bancos anterior al inicio registrado tarde, en el mismo ejercicio, va al concepto bancario', async () => {
    await armarAperturaEn('2000-01-01');

    await e.avisar(movimiento({ fecha: '2025-12-20' }), delMovimiento());

    expect(haberDelCosto()).toEqual([[e.cuentasDeHechos.gasto.id, 112_000]]);
  });

  it('un movimiento de Bancos que recogió la apertura va a la transitoria', async () => {
    await armarAperturaEn('2026-12-01');

    await e.avisar(movimiento({ fecha: '2025-12-20' }), delMovimiento());

    expect(haberDelCosto()).toEqual([[cuentas.transitoria, 112_000]]);
  });
});

describe('costo asignado de un origen procesado sin partida', () => {
  it('un movimiento de Bancos sin monto (sin partida) va a la transitoria, no al gasto ni a otros ingresos', async () => {
    const registrado = movimiento({ montoCentavos: 0, conceptos: [] });

    await e.avisar(registrado, delMovimiento());

    expect(e.hechos.de(registrado.id)?.estado).toBe('sin_partida');
    expect(haberDelCosto()).toEqual([[cuentas.transitoria, 112_000]]);
  });
});

describe('costo asignado de un ejercicio anterior', () => {
  it('una compra de un año anterior con partida va a otros ingresos (esté cerrado o no)', async () => {
    await armarAperturaEn('2000-01-01');

    await e.avisar(factura({ fechaEmision: '2026-03-10' }), asignado({ fecha: '2027-02-10' }));

    expect(haberDelCosto()).toEqual([[cuentas.otrosIngresos, 112_000]]);
  });

  it('un movimiento de un año anterior con partida va a otros ingresos', async () => {
    await e.avisar(movimiento({ fecha: '2026-03-10' }), delMovimiento({ fecha: '2027-02-10' }));

    expect(haberDelCosto()).toEqual([[cuentas.otrosIngresos, 112_000]]);
  });

  it('una compra del mismo año va al gasto del concepto', async () => {
    await e.avisar(factura(), asignado());

    expect(haberDelCosto()[0]).toEqual([e.cuentasDeHechos.gasto.id, 100_000]);
  });
});

describe('costo asignado: el ejercicio es el de la fecha de efecto, no el de la fecha del hecho', () => {
  it('una factura de diciembre contabilizada en enero (diciembre cerrado), asignada en enero, va al gasto del concepto', async () => {
    cerrarDiciembreDe2026();
    await e.avisar(
      factura({ fechaEmision: '2026-12-20', fechaDeEfecto: '2026-12-20' }),
      asignado({ fecha: '2027-01-10' }),
    );

    expect(haberDelCosto()).toEqual([
      [e.cuentasDeHechos.gasto.id, 100_000],
      [cuentas.ivaNoAcreditable, 12_000],
    ]);
  });

  it('una asignación de diciembre contabilizada tras cerrar diciembre, con origen de diciembre, va a otros ingresos', async () => {
    await e.avisar(factura({ fechaEmision: '2026-12-10', fechaDeEfecto: '2026-12-10' }));
    cerrarDiciembreDe2026();

    await e.avisar(asignado({ fecha: '2026-12-20' }));

    expect(haberDelCosto()).toEqual([[cuentas.otrosIngresos, 112_000]]);
  });

  it('una asignación que esperó (origen con error) y se contabiliza en otro ejercicio compara con el ejercicio donde de verdad queda (el del origen, también contabilizado tarde)', async () => {
    e.enlaces.quitar('gasto_por_concepto', 'concepto-1');
    await e.avisar(
      factura({ fechaEmision: '2026-12-10', fechaDeEfecto: '2026-12-10' }),
      asignado({ fecha: '2026-12-20' }),
    );
    cerrarDiciembreDe2026();
    e.enlaces.enlazar('gasto_por_concepto', e.cuentasDeHechos.gasto.id, 'concepto-1');

    await e.reprocesar();

    expect(haberDelCosto()[0]).toEqual([e.cuentasDeHechos.gasto.id, 100_000]);
  });
});

describe('costo asignado cuyo origen espera', () => {
  it('con el hecho del origen con error, el costo espera y se contabiliza al reprocesar', async () => {
    e.enlaces.quitar('gasto_por_concepto', 'concepto-1');
    const compra = factura();
    const costo = asignado();

    await e.avisar(compra, costo);

    expect(e.hechos.de(compra.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'falta_enlace' });
    expect(e.hechos.de(costo.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'origen_por_contabilizar' });
    expect(e.partidasAutomaticas()).toHaveLength(0);

    e.enlaces.enlazar('gasto_por_concepto', e.cuentasDeHechos.gasto.id, 'concepto-1');
    await e.reprocesar();

    expect(e.hechos.de(costo.id)?.estado).toBe('contabilizado');
    expect(haberDelCosto()[0]).toEqual([e.cuentasDeHechos.gasto.id, 100_000]);
  });

  it('con el hecho del origen aún pendiente, el costo espera', async () => {
    const compra = factura();
    e.pendientesDelRegistro(compra);
    const costo = asignado();

    await e.avisar(costo);

    expect(e.hechos.de(costo.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'origen_por_contabilizar' });
  });
});

describe('partida del origen corregida', () => {
  it('si la corrección la pasa a otro ejercicio, el costo asignado vuelve a planearse', async () => {
    const registrado = movimiento({ fecha: '2027-01-05' });
    const costo = delMovimiento({ fecha: '2027-02-10' });
    await e.avisar(registrado, costo);
    expect(haberDelCosto()).toEqual([[e.cuentasDeHechos.gasto.id, 112_000]]);

    const corregido = eventoRegistrado('bancos.movimiento_corregido', {
      empresaId: 'e',
      movimientoId: 'mov-1',
      antes: nota({ fecha: '2027-01-05' }),
      despues: nota({ fecha: '2026-12-20' }),
    });
    await e.avisar(corregido);

    expect(haberDelCosto()).toEqual([[cuentas.otrosIngresos, 112_000]]);
    const reversas = e.partidasAutomaticas().filter((p) => p.instantanea().reversaDeId !== null);
    expect(reversas).toHaveLength(1);
  });
});
