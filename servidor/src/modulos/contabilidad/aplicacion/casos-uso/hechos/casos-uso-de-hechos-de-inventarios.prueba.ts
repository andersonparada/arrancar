import { beforeEach, describe, expect, it } from 'vitest';
import {
  armarEscenarioDeInventarios,
  compra,
  deInventarios,
  devolucion,
  marca,
  notaDeCredito,
  recepcion,
  renglon,
} from '../../../pruebas/escenario-de-hechos-de-inventarios.soporte.js';

let e: Awaited<ReturnType<typeof armarEscenarioDeInventarios>>;

beforeEach(async () => {
  e = await armarEscenarioDeInventarios();
});

const venta = () =>
  deInventarios('salida_por_venta', { documentoId: 'venta-1', fecha: '2026-03-15', renglones: [renglon()] }, 1);

describe('venta en espera', () => {
  it('queda con error visible (regla de venta pendiente), sin partida', async () => {
    const evento = venta();

    await e.avisar(evento);

    expect(e.hechos.de(evento.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'regla_de_venta_pendiente' });
    expect(e.partidasAutomaticas()).toEqual([]);
  });

  it('anularla queda como alta por contabilizar y nunca sin partida en silencio', async () => {
    const anulacion = deInventarios('documento_anulado', { documentoId: 'venta-1', fecha: '2026-03-15' });

    await e.avisar(venta());
    await e.avisar(anulacion);

    expect(e.hechos.de(anulacion.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'alta_por_contabilizar' });
  });
});

/** Las cuentas que tocan la compra y la marca, ya compensadas. */
const saldos = () => ({
  gasto: e.saldo('gasto_por_concepto'),
  ivaNoAcreditable: e.saldo('iva_no_acreditable'),
  puente: e.saldo('puente_compras_de_inventario'),
  otrosIngresos: e.saldo('otros_ingresos'),
  apertura: e.saldo('apertura_por_regularizar'),
});
const EN_CERO = { gasto: 0, ivaNoAcreditable: 0, puente: 0, otrosIngresos: 0, apertura: 0 };
const CON_IVA = { costoCentavos: 112_000, ivaNoAcreditableCentavos: 12_000 };

describe('marca de inventario e IVA no acreditable: se abona exactamente lo que se cargó', () => {
  it('quitar la marca deja la compra como una que nunca se marcó, y devolverla, como estaba', async () => {
    await e.avisar(compra([{ enPuente: true, ivaNoAcreditable: 12_000 }]));
    await e.avisar(marca(false, '2026-04-01', CON_IVA));

    expect(saldos()).toEqual({ ...EN_CERO, gasto: 100_000, ivaNoAcreditable: 12_000 });
    await e.avisar(marca(true, '2026-04-02', CON_IVA));
    expect(saldos()).toEqual({ ...EN_CERO, puente: 112_000 });
  });

  it('lo mismo en una nota de crédito', async () => {
    const deLaNota = { ...CON_IVA, documentoId: 'nota-1', esNotaDeCredito: true };
    await e.avisar(notaDeCredito({ enPuente: true, ivaNoAcreditable: 12_000 }));
    await e.avisar(marca(false, '2026-04-01', deLaNota));

    expect(saldos()).toEqual({ ...EN_CERO, gasto: -100_000, ivaNoAcreditable: -12_000 });
    await e.avisar(marca(true, '2026-04-02', deLaNota));
    expect(saldos()).toEqual({ ...EN_CERO, puente: -112_000 });
  });

  it('la recepción de una compra que fue a gasto abona el gasto y el IVA no acreditable', async () => {
    await e.avisar(compra([{ enPuente: false, ivaNoAcreditable: 12_000 }]));
    await e.avisar(recepcion({ ...CON_IVA }));

    expect(saldos()).toEqual(EN_CERO);
    expect(e.saldo('inventario')).toBe(112_000);
  });

  it.each([
    ['el mismo año', '2026-05-01'],
    ['el año anterior', '2027-02-01'],
  ])('devolver la marca compara con cuando se quitó (%s que la compra)', async (_, fecha) => {
    await e.avisar(compra([{ enPuente: true }]));
    await e.avisar(marca(false, fecha));
    await e.avisar(marca(true, fecha));

    expect(saldos()).toEqual({ ...EN_CERO, puente: 100_000 });
  });

  it('devolverla en un ejercicio posterior a cuando se quitó va a otros ingresos', async () => {
    await e.avisar(compra([{ enPuente: true }]));
    await e.avisar(marca(false, '2026-05-01'));
    await e.avisar(marca(true, '2027-02-01'));

    expect(saldos()).toEqual({ ...EN_CERO, gasto: 100_000, otrosIngresos: -100_000, puente: 100_000 });
  });

  it('de dos líneas de una compra que recogió la apertura, reclasificar una no cambia la otra', async () => {
    const lineas = [{ enPuente: false }, { lineaId: 'l2', enPuente: false }];
    await e.avisar(compra(lineas, { fechaEmision: '2025-12-01', fechaDeEfecto: '2025-12-01' }));
    await e.avisar(marca(true, '2026-04-01'));
    await e.avisar(recepcion({ lineaEnPuente: false }));

    expect(saldos()).toEqual({ ...EN_CERO, puente: 100_000, apertura: -200_000 });
  });
});

describe('devolución con una nota de crédito sin la marca (C-3)', () => {
  const comprarYAcreditar = async (cambios: Record<string, unknown> = {}) => {
    await e.avisar(compra([{ enPuente: true, ivaNoAcreditable: 12_000 }]));
    await e.avisar(notaDeCredito({ enPuente: false, ivaNoAcreditable: 12_000 }, cambios));
  };

  it('en el mismo ejercicio carga las cuentas que la nota abonó', async () => {
    await comprarYAcreditar();
    await e.avisar(devolucion(CON_IVA));

    expect(saldos()).toEqual({ ...EN_CERO, puente: 112_000 });
  });

  it('sobre una factura de un ejercicio cerrado carga otros ingresos, donde abonó la nota', async () => {
    await comprarYAcreditar({ documentoAfectado: { documentoId: 'x', fechaDeEfecto: '2025-05-01' } });
    await e.avisar(devolucion(CON_IVA));

    expect(saldos()).toEqual({ ...EN_CERO, puente: 112_000 });
  });

  it('con la nota en un ejercicio anterior carga el gasto del concepto', async () => {
    await comprarYAcreditar();
    await e.avisar(devolucion(CON_IVA, '2027-01-15'));

    expect(saldos()).toEqual({ ...EN_CERO, puente: 112_000, gasto: 12_000, ivaNoAcreditable: -12_000 });
  });

  it('con la nota recogida por la apertura carga la transitoria', async () => {
    await e.avisar(notaDeCredito({ enPuente: false }, { fechaEmision: '2025-12-01', fechaDeEfecto: '2025-12-01' }));
    await e.avisar(devolucion());

    expect(saldos()).toEqual({ ...EN_CERO, apertura: 100_000 });
  });

  it('con la nota pendiente espera', async () => {
    const evento = devolucion();
    e.pendientesDelRegistro(notaDeCredito({ enPuente: false }));

    await e.avisar(evento);

    expect(e.hechos.de(evento.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'origen_por_contabilizar' });
  });
});

describe('error de registro en el ejercicio siguiente', () => {
  const corregir = (clase: string, causa: string) =>
    deInventarios('ajuste_aprobado', {
      documentoId: 'ajuste-1',
      fecha: '2027-01-10',
      numeroDeAjuste: 1,
      renglones: [
        renglon({
          causa: 'error_de_registro',
          destinoDelSobrante: null,
          destinoOriginal: { documentoId: 'salida-1', clase, causa, destino: null, conceptoDeGastoId: null },
        }),
      ],
    });

  const salidaEspecial = (causa: string) =>
    deInventarios('salida_especial', { documentoId: 'salida-1', fecha: '2026-12-05', causa, renglones: [renglon()] });

  it('el retiro del dueño vuelve a su cuenta: no nace un ingreso', async () => {
    await e.avisar(salidaEspecial('retiro_del_dueno'));
    await e.avisar(corregir('salida_especial', 'retiro_del_dueno'));

    expect(e.saldo('retiros_del_propietario')).toBe(0);
    expect(e.saldo('otros_ingresos')).toBe(0);
    expect(e.saldo('inventario')).toBe(0);
  });

  it('lo que fue gasto va a otros ingresos', async () => {
    e.enlaces.enlazar('donaciones_y_muestras', e.cuentasDeHechos.gasto.id);

    await e.avisar(salidaEspecial('donacion'));
    await e.avisar(corregir('salida_especial', 'donacion'));

    expect(e.saldo('gasto_por_concepto')).toBe(100_000);
    expect(e.saldo('otros_ingresos')).toBe(-100_000);
  });
});

/** Que un origen en espera no deje ninguna partida lo prueba la base real (el doble no deshace el punto de guardado). */
describe('un ajuste que corrige dos documentos', () => {
  const salidaDe = (documentoId: string) =>
    deInventarios('salida_especial', { documentoId, fecha: '2026-03-05', causa: 'donacion', renglones: [renglon()] });

  const correccionDe = (documentoId: string) =>
    renglon({
      causa: 'error_de_registro',
      destinoDelSobrante: null,
      destinoOriginal: {
        ...{ documentoId, clase: 'salida_especial', causa: 'donacion' },
        ...{ destino: null, conceptoDeGastoId: null },
      },
    });

  const ajuste = () =>
    deInventarios('ajuste_aprobado', {
      documentoId: 'ajuste-1',
      fecha: '2026-03-20',
      numeroDeAjuste: 1,
      renglones: [correccionDe('salida-1'), correccionDe('salida-2')],
    });

  beforeEach(async () => {
    e.enlaces.enlazar('donaciones_y_muestras', e.cuentasDeHechos.gasto.id);
    await e.avisar(salidaDe('salida-1'));
  });

  it('con los dos orígenes contabilizados asienta las dos partidas', async () => {
    await e.avisar(salidaDe('salida-2'));
    await e.avisar(ajuste());

    expect(e.saldo('inventario')).toBe(0);
    expect(e.saldo('gasto_por_concepto')).toBe(0);
  });

  it('con uno pendiente queda origen_por_contabilizar', async () => {
    const evento = ajuste();
    e.pendientesDelRegistro(salidaDe('salida-2'));

    await e.avisar(evento);

    expect(e.hechos.de(evento.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'origen_por_contabilizar' });
  });
});
