/** CT-ORI-m, H2 y H3: lo ya contabilizado se reconoce por la línea original, no por el enlace de hoy. */
import { beforeEach, describe, expect, it } from 'vitest';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Cuenta } from '../../../dominio/cuenta.js';
import {
  armarEscenarioDeInventarios,
  compra,
  COMPRA,
  devolucion,
  NOTA,
  notaDeCredito,
  recepcion,
} from '../../../pruebas/escenario-de-hechos-de-inventarios.soporte.js';
import { datosDeFactura, eventoRegistrado } from '../../../pruebas/escenario-de-hechos.soporte.js';
import { saldoDe } from '../../../pruebas/saldos-de-partidas.soporte.js';

let e: Awaited<ReturnType<typeof armarEscenarioDeInventarios>>;

beforeEach(async () => {
  e = await armarEscenarioDeInventarios();
});

const otraCuenta = async (codigo: string) => {
  const resultados = codigo.startsWith('2')
    ? ({ tipo: 'resultados', claseDeFlujo: 'operacion', naturaleza: 'deudora', rubro: 'otros_gastos' } as const)
    : {};
  return (await e.crearDetalle({ codigo, nombre: `Otra ${codigo}`, ...resultados })).id;
};

const anulacion = (documentoId: string) =>
  eventoRegistrado(
    'libro-de-compras.documento_anulado',
    { documentoId, fecha: '2026-04-05', causa: 'fel_anulada_por_el_emisor', periodoDeclarado: true },
    2,
  );

const factura = () => eventoRegistrado('libro-de-compras.documento_registrado', datosDeFactura(), 2);

describe('H2: el IVA ya declarado de una compra anulada', () => {
  beforeEach(() => e.enlaces.enlazar('iva_por_rectificar', e.cuentasDeHechos.rectificar.id));

  it('va a IVA por rectificar aunque el enlace del crédito fiscal haya cambiado', async () => {
    const { iva, rectificar, gasto, proveedores } = e.cuentasDeHechos;
    await e.avisar(factura());
    const nueva = await otraCuenta('1.9');
    e.enlaces.enlazar('iva_credito_fiscal', nueva);

    await e.avisar(anulacion('doc-1'));

    expect(saldoDe(e, iva.id)).toBe(12_000);
    expect(saldoDe(e, nueva)).toBe(0);
    expect(saldoDe(e, rectificar.id)).toBe(-12_000);
    expect(saldoDe(e, gasto.id)).toBe(0);
    expect(saldoDe(e, proveedores.id)).toBe(0);
  });

  it('y aunque el enlace del crédito fiscal se haya quitado, sin esperar', async () => {
    await e.avisar(factura());
    e.enlaces.quitar('iva_credito_fiscal');
    const baja = anulacion('doc-1');

    await e.avisar(baja);

    expect(e.hechos.de(baja.id)?.estado).toBe('contabilizado');
    expect(saldoDe(e, e.cuentasDeHechos.rectificar.id)).toBe(-12_000);
  });
});

describe('H2: en un ejercicio cerrado y en una nota de crédito', () => {
  beforeEach(() => e.enlaces.enlazar('iva_por_rectificar', e.cuentasDeHechos.rectificar.id));

  it('la compra de un año cerrado y ya declarada: IVA por rectificar, gasto a ajustes y por pagar en su cuenta', async () => {
    const { gasto, proveedores, rectificar, reversa, iva } = e.cuentasDeHechos;
    e.enlaces.enlazar('ajustes_de_ejercicios_anteriores', reversa.id);
    await e.avisar(factura());
    e.periodos.poner(2026, 13, 'cerrado');
    const baja = anulacion('doc-1');
    Object.assign(baja.datos, { fecha: '2027-02-05' });

    await e.avisar(baja);

    expect([saldoDe(e, rectificar.id, 2027), saldoDe(e, reversa.id, 2027)]).toEqual([-12_000, -100_000]);
    expect([saldoDe(e, proveedores.id, 2027), saldoDe(e, gasto.id, 2027), saldoDe(e, iva.id, 2027)]).toEqual([
      112_000, 0, 0,
    ]);
  });

  it('al anular una nota de crédito declarada, el IVA va al Debe de IVA por rectificar', async () => {
    await e.avisar(compra([{ enPuente: false }]), notaDeCredito({ enPuente: false }));

    await e.avisar(anulacion(NOTA));

    expect(saldoDe(e, e.cuentasDeHechos.rectificar.id)).toBe(12_000);
    expect(e.saldo('iva_credito_fiscal')).toBe(0);
  });
});

describe('H2: lo que guarda cada línea y sus protecciones', () => {
  const funciones = () => e.partidasAutomaticas()[0]!.lineas.map(({ rol, llave }) => [rol, llave]);

  it('la compra guarda el rol y la llave de cada línea', async () => {
    await e.avisar(factura());

    expect(funciones()).toEqual([
      ['gasto_por_concepto', 'concepto-1'],
      ['iva_credito_fiscal', null],
      ['proveedores', null],
    ]);
  });

  it('sin el enlace de IVA por rectificar, la anulación espera', async () => {
    await e.avisar(factura());
    const baja = anulacion('doc-1');

    await e.avisar(baja);

    expect(e.hechos.de(baja.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'falta_enlace' });
  });

  it('una partida anterior sin rol en sus líneas queda con error y no se toca', async () => {
    await e.avisar(factura());
    for (const linea of e.partidasAutomaticas()[0]!.lineas) Object.assign(linea, { rol: null, llave: null });
    const baja = anulacion('doc-1');

    await e.avisar(baja);

    expect(e.hechos.de(baja.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'partida_sin_rol' });
    expect(e.partidasAutomaticas()).toHaveLength(1);
  });
});

describe('H3: la nota que fue a «otros ingresos»', () => {
  /** La factura es de 2025: la nota de 2026 no rebaja el gasto, va a otros ingresos. */
  const afectado = { documentoId: COMPRA, fechaDeEfecto: '2025-05-01' };

  const comprarYAcreditar = () =>
    e.avisar(
      compra([{ enPuente: false }]),
      recepcion(),
      notaDeCredito({ enPuente: false }, { documentoAfectado: afectado }),
    );

  it.each(['cambió', 'se quitó'])('si el enlace %s, la devolución lo saca de donde quedó', async (caso) => {
    await comprarYAcreditar();
    const original = e.saldo('otros_ingresos');
    const nueva = await otraCuenta('2.6');
    if (caso === 'cambió') e.enlaces.enlazar('otros_ingresos', nueva);
    else e.enlaces.quitar('otros_ingresos');
    const gastoAntes = e.saldo('gasto_por_concepto');

    await e.avisar(devolucion());

    expect(original).toBe(-100_000);
    expect(e.saldo('otros_ingresos')).toBe(0);
    expect(saldoDe(e, nueva)).toBe(0);
    expect(e.saldo('gasto_por_concepto')).toBe(gastoAntes);
  });
});

describe('H5: una cuenta inactiva que usó la partida original', () => {
  it('lo dice con su código y nombre, y qué hacer', async () => {
    e.enlaces.enlazar('iva_por_rectificar', e.cuentasDeHechos.rectificar.id);
    await e.avisar(factura());
    const gasto = (await e.cuentas.buscar(Identificador.desde(e.cuentasDeHechos.gasto.id)))!;
    await e.cuentas.guardar(Cuenta.reconstruir({ ...gasto.instantanea(), activo: false }));
    const baja = anulacion('doc-1');

    await e.avisar(baja);

    expect(e.hechos.de(baja.id)?.errorDetalle).toBe(
      `La cuenta ${gasto.codigo} ${gasto.instantanea().nombre} está inactiva y la usó la partida original. ` +
        'Reactívela y pulse «Volver a procesar» en «Hechos sin partida». Si al final queda con saldo, trasládelo.',
    );
  });
});
