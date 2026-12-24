import { beforeEach, describe, expect, it } from 'vitest';
import { armarEscenarioDeHechos, eventoRegistrado } from '../../../pruebas/escenario-de-hechos.soporte.js';

/**
 * CT-ORI-h: reprocesar una anulación no deshace lo que nació después que ella, y anular un cheque de apertura ligado
 * tarde devuelve el dinero al banco. El escenario inicia el 01/01/2026 y la apertura se arma el 20/01.
 */

type Escenario = Awaited<ReturnType<typeof armarEscenarioDeHechos>>;
let e: Escenario;
let numero = 0;

const ANTES = '2026-01-10T12:00:00Z';
const DESPUES = '2026-03-05T12:00:00Z';

beforeEach(async () => {
  e = await armarEscenarioDeHechos();
  numero = 0;
  e.enlaces.enlazar('cuenta_bancaria', e.banco.id, 'banco-1');
  e.enlaces.enlazar('caja_chica', e.caja.id);
  e.enlaces.enlazar('documentos_por_asignar', e.cuentasDeHechos.iva.id);
  e.enlaces.enlazar('apertura_por_regularizar', e.cuentasDeHechos.rectificar.id);
});

const armar = async () =>
  (await e.inicios.obtener())!.marcarIniciada({
    en: new Date('2026-01-20T12:00:00Z'),
    por: 'u',
    modulos: ['caja-chica', 'cuentas-por-pagar', 'bancos'],
  });

const evento = (nombre: string, datos: object, ocurrido: string) => ({
  ...eventoRegistrado(nombre, datos),
  ocurridoEn: new Date(ocurrido),
  numero: ++numero,
});

const asignado = (fecha: string, ocurrido: string) =>
  evento(
    'caja-chica.comprobante_asignado',
    {
      ...{ comprobanteId: 'c-1', fondoId: 'f-1', clase: 'documento', fecha, montoCentavos: 120_000 },
      resta: false,
    },
    ocurrido,
  );

const devuelto = () =>
  evento(
    'caja-chica.comprobante_quitado',
    { comprobanteId: 'c-1', fecha: '2025-12-10', motivo: 'devuelto_a_la_bandeja' },
    DESPUES,
  );

/** Las partidas sin anular, con su fecha y si son de lo recogido. */
const vigentes = () =>
  e
    .partidasAutomaticas()
    .map((partida) => partida.instantanea())
    .filter(({ estado }) => estado === 'contabilizada')
    .map(({ fecha, deLoRecogido, reversaDeId }) => ({ fecha, deLoRecogido, reversa: !!reversaDeId }));

describe('reprocesar una devolución después de asignar otra vez', () => {
  async function devolverYAsignarOtraVez(armada: boolean) {
    const primera = asignado('2025-12-10', ANTES);
    await e.avisar(primera);
    if (armada) await armar();
    e.pendientesDelRegistro(devuelto());
    await e.avisar(asignado('2026-03-10', '2026-03-10T12:00:00Z'));
  }

  it('asienta la contraria y conserva la partida de la asignación nueva', async () => {
    await devolverYAsignarOtraVez(true);

    await e.reprocesar();

    expect(vigentes()).toEqual([
      { fecha: '2026-03-10', deLoRecogido: false, reversa: false },
      { fecha: '2026-03-05', deLoRecogido: true, reversa: false },
    ]);
  });

  it('devuelta antes de armar no asienta nada y conserva la asignación nueva', async () => {
    await devolverYAsignarOtraVez(false);
    (await e.inicios.obtener())!.marcarIniciada({
      en: new Date('2026-04-01T12:00:00Z'),
      por: 'u',
      modulos: ['caja-chica'],
    });

    await e.reprocesar();

    expect(vigentes()).toEqual([{ fecha: '2026-03-10', deLoRecogido: false, reversa: false }]);
  });
});

const cheque = (cambios: Record<string, unknown>) =>
  evento(
    'cuentas-por-pagar.pago_registrado',
    {
      ...{ pagoId: 'p-1', numero: 1, proveedorId: 'prov-1', forma: 'cheque_de_apertura', fecha: '2025-12-20' },
      ...{ montoEnQuetzalesCentavos: 70_000, cuentaBancariaId: 'banco-1', efecto: 'banco' },
      ...cambios,
    },
    DESPUES,
  );

const anulado = (anulacionEnBancos: 'sin_inverso' | 'con_inverso', fecha: string) =>
  evento(
    'cuentas-por-pagar.pago_anulado',
    { pagoId: 'p-1', efecto: 'banco', anulacionEnBancos, fecha },
    '2026-04-02T12:00:00Z',
  );

const lineasDe = (indice: number) =>
  e
    .partidasAutomaticas()
    [indice]!.instantanea()
    .lineas.map(({ cuentaId, debe, haber }) => [cuentaId, debe - haber]);

describe('anular un cheque de apertura ligado contra la transitoria', () => {
  it.each([
    { caso: 'ligado tarde, sin inverso', cambios: {}, forma: 'sin_inverso' as const, fecha: '2025-12-20' },
    { caso: 'ligado tarde, con inverso', cambios: {}, forma: 'con_inverso' as const, fecha: '2026-04-02' },
    {
      caso: 'desligado y vuelto a ligar',
      cambios: { fecha: '2026-02-10', chequeYaDesligado: true },
      forma: 'sin_inverso' as const,
      fecha: '2026-02-10',
    },
  ])('$caso: el banco recupera el dinero y la transitoria se queda', async ({ cambios, forma, fecha }) => {
    await armar();
    await e.avisar(cheque(cambios));

    await e.avisar(anulado(forma, fecha));

    expect(vigentes()).toMatchObject([{ deLoRecogido: false }, { fecha: '2026-04-02', deLoRecogido: true }]);
    expect(lineasDe(1)).toEqual([
      [e.cuentasDeHechos.proveedores.id, -70_000],
      [e.banco.id, 70_000],
    ]);
  });

  it('con la transitoria enlazada a otra cuenta, el banco recupera el dinero y la anterior no se mueve', async () => {
    await armar();
    await e.avisar(cheque({}));
    e.enlaces.enlazar('apertura_por_regularizar', e.cuentasDeHechos.gasto.id);

    await e.avisar(anulado('sin_inverso', '2025-12-20'));

    expect(lineasDe(1)).toEqual([
      [e.cuentasDeHechos.proveedores.id, -70_000],
      [e.banco.id, 70_000],
    ]);
  });

  it('si la partida no guarda roles, queda con error y no asienta nada', async () => {
    await armar();
    await e.avisar(cheque({}));
    for (const partida of e.partidasAutomaticas())
      for (const linea of partida.instantanea().lineas) Object.assign(linea, { rol: null });
    const baja = anulado('sin_inverso', '2025-12-20');

    await e.avisar(baja);

    expect(e.hechos.de(baja.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'partida_sin_rol' });
    expect(e.partidasAutomaticas()).toHaveLength(1);
  });
});

describe('reprocesar la reapertura de un retiro que se volvió a liquidar', () => {
  const liquidado = (fecha: string, ocurrido: string) =>
    evento(
      'cuentas-por-pagar.retiro_liquidado',
      { retiroId: 'r-1', numero: 1, fecha, devueltoCentavos: 50_000, faltanteCentavos: 0, cuentaBancariaId: 'banco-1' },
      ocurrido,
    );

  it('asienta la contraria y conserva la segunda liquidación', async () => {
    e.enlaces.enlazar('efectivo_para_pagos', e.caja.id);
    await e.avisar(liquidado('2025-12-20', ANTES));
    await armar();
    const reabierto = { retiroId: 'r-1', fecha: '2026-03-05', anulacionEnBancos: 'con_inverso' };
    e.pendientesDelRegistro(evento('cuentas-por-pagar.retiro_reabierto', reabierto, DESPUES));
    await e.avisar(liquidado('2026-03-10', '2026-03-10T12:00:00Z'));

    await e.reprocesar();

    expect(vigentes()).toEqual([
      { fecha: '2026-03-10', deLoRecogido: false, reversa: false },
      { fecha: '2026-03-05', deLoRecogido: true, reversa: false },
    ]);
  });
});

describe('anular una recepción con un recálculo del costo que la apertura ya traía', () => {
  it('saca del inventario lo recibido y lo recalculado', async () => {
    const inventario = await e.crearDetalle({ codigo: '1.8', nombre: 'Inventario' });
    e.enlaces.enlazar('inventario', inventario.id, 'suministros');
    e.enlaces.enlazar('puente_compras_de_inventario', e.caja.id);
    e.enlaces.enlazar('costo_de_ventas', e.cuentasDeHechos.gasto.id, 'suministros');
    const deInventarios = (nombre: string, datos: object, ocurrido: string) => ({
      ...evento(nombre, datos, ocurrido),
      version: 2,
    });
    const renglon = { tipoDeInventario: 'suministros', costoCentavos: 120_000, lineaEnPuente: true };
    const recepcion = { documentoId: 'i-1', numero: 1, fecha: '2025-12-10', causa: 'compra', renglones: [renglon] };
    const diferencia = {
      ...{ documentoId: 'i-1', fecha: '2025-12-15', diferenciaCentavos: 5_000, residuoCentavos: 0 },
      ...{ tipoDeInventario: 'suministros', tipoOriginal: 'suministros' },
    };
    const recalculo = { fecha: '2025-12-15', recalculoId: 'x-1', diferencias: [diferencia], repartos: [] };
    await e.avisar(deInventarios('inventarios.entrada_registrada', recepcion, ANTES));
    await e.avisar(deInventarios('inventarios.costo_recalculado', recalculo, ANTES));
    (await e.inicios.obtener())!.marcarIniciada({
      en: new Date('2026-01-20T12:00:00Z'),
      por: 'u',
      modulos: ['inventarios'],
    });

    const anulada = { documentoId: 'i-1', numero: 1, fecha: '2025-12-10' };
    await e.avisar(deInventarios('inventarios.documento_anulado', anulada, DESPUES));

    const delInventario = lineasDe(0).filter(([cuenta]) => cuenta === inventario.id);
    expect(delInventario.reduce((suma, [, monto]) => suma + Number(monto), 0)).toBe(-125_000);
  });
});
