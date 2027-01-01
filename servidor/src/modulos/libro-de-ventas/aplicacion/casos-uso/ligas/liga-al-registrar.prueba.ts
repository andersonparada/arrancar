import { beforeEach, describe, expect, it } from 'vitest';
import {
  armarEscenarioDeVentas,
  solicitudDeVenta,
  type EscenarioDeVentas,
} from '../../../pruebas/escenario-de-ventas.soporte.js';
import { ventaLigada } from '../../../pruebas/ventas-anotadas.soporte.js';

let e: EscenarioDeVentas;

beforeEach(() => {
  e = armarEscenarioDeVentas();
});

const registrar = (cambios: Parameters<typeof solicitudDeVenta>[0] = {}) =>
  e.registrar.ejecutar(e.operador, solicitudDeVenta(cambios));

const hallar = (venta = ventaLigada()) => {
  e.ventasAnotadas.halladas = {
    ventas: [{ ...venta, motivo: null, condicion: 'contado' }],
    enOtraCaja: 0,
    delCliente: 1,
    delDia: null,
  };
  e.ventasAnotadas.preparada = { ventas: [venta], cargoIds: [], serviciosSinCobrar: false };
  return venta;
};

describe('la factura de una venta ya anotada sin factura', () => {
  it('sin respuesta no se registra: pregunta', async () => {
    hallar();

    await expect(registrar()).rejects.toMatchObject({ codigo: 'factura_de_venta_anotada' });
  });

  it('con «sí» de contado queda sin destino, con el mes de la entrega y la regularización', async () => {
    const venta = hallar();

    const { documento } = await registrar({ ventasAnotadas: [venta.ventaId] });

    expect(documento).toMatchObject({ destino: null, periodo: '2026-03-01' });
    expect(e.ventasAnotadas.guardadas).toMatchObject([{ documentoId: documento.id, ventaIds: [venta.ventaId] }]);
  });

  it('con «es otra venta» la registra y lo deja en la auditoría', async () => {
    hallar();

    await registrar({ esOtraVenta: true });

    expect(e.ventasAnotadas.guardadas).toEqual([]);
    expect(e.auditoria.entradas.map(({ motivo }) => motivo)).toContainEqual(expect.stringMatching(/^es_otra_venta/));
  });

  it('un total distinto del de las ventas no se liga', async () => {
    const venta = hallar(ventaLigada({ totalCentavos: 5000 }));

    await expect(registrar({ ventasAnotadas: [venta.ventaId] })).rejects.toMatchObject({ codigo: 'liga_no_valida' });
  });

  it('propone el mes de la entrega de bienes; dejarlo en el de la factura pide motivo', async () => {
    const venta = hallar(ventaLigada({ fecha: '2026-02-20' }));
    const ligada = { ventasAnotadas: [venta.ventaId] };

    await expect(registrar({ ...ligada, fechaDelImpuesto: '2026-03-15' })).rejects.toMatchObject({
      codigo: 'mes_del_impuesto_no_valido',
    });
    const { documento } = await registrar(ligada);

    expect(documento.periodo).toBe('2026-02-01');
  });

  it('con Cuentas por cobrar apagado no pregunta', async () => {
    hallar();
    e.ventasAnotadas.encendido = false;

    await expect(registrar()).resolves.toBeDefined();
  });

  it('el IVA de una venta con combo se cuenta una sola vez: sin aviso de diferencia', async () => {
    const linea = ventaLigada().lineas[0]!;
    const venta = hallar(ventaLigada({ lineas: [{ ...linea, tipo: 'combo' }, linea] }));

    const { avisos } = await registrar({ ventasAnotadas: [venta.ventaId] });

    expect(avisos.join(' ')).not.toContain('no coincide');
  });

  it('un mes anterior sin venta ligada pide motivo', async () => {
    await expect(registrar({ fechaDelImpuesto: '2026-02-10' })).rejects.toMatchObject({
      codigo: 'mes_del_impuesto_no_valido',
    });
    const { documento } = await registrar({ fechaDelImpuesto: '2026-02-10', motivoDelImpuesto: 'Se entregó antes' });

    expect(documento.periodo).toBe('2026-02-01');
  });

  it('un número repetido responde «repetido», nunca la pregunta', async () => {
    await registrar({ numero: '900' });
    hallar();

    await expect(registrar({ numero: '900' })).rejects.toMatchObject({ codigo: 'documento_repetido' });
  });

  it('con solo ventas del día, «es otra venta» queda en la auditoría y la pregunta calla el monto', async () => {
    const delDia = {
      ...{ dia: '2026-03-10', cuantas: 2, totalCentavos: null, cajas: [] },
      ...{ sinMarcar: 0, noEntran: 0, limiteCentavos: 5000, deOtraCaja: 1 },
    };
    e.ventasAnotadas.halladas = { ventas: [], enOtraCaja: 0, delCliente: 0, delDia };

    await expect(registrar()).rejects.toThrow('algunas de cajas que usted no ve');
    await registrar({ esOtraVenta: true });

    expect(e.auditoria.entradas.map(({ motivo }) => motivo)).toContain(
      'es_otra_venta: 2 ventas sin factura del 2026-03-10',
    );
  });

  const linea = ventaLigada().lineas[0]!;

  it.each([
    ['de bienes pagada', 'bien', false],
    ['con servicios y saldo', 'servicio', true],
  ] as const)('de otra caja y %s, el mes del impuesto responde siempre lo mismo', async (_caso, tipo, conSaldo) => {
    const venta = hallar(ventaLigada({ fecha: '2026-02-20', oculta: true, lineas: [{ ...linea, tipo }] }));
    e.ventasAnotadas.preparada.serviciosSinCobrar = conSaldo;
    const ligada = { ventasAnotadas: [venta.ventaId] };
    const rechazos = [{}, { fechaDelImpuesto: '2026-03-15' }, { fechaDelImpuesto: '2026-01-15' }];

    for (const cambios of rechazos) {
      await expect(registrar({ ...ligada, ...cambios })).rejects.toMatchObject({
        codigo: 'mes_del_impuesto_por_elegir',
        message: expect.stringMatching(/^Es de una caja que usted no ve/),
      });
    }
    const conMotivo = { fechaDelImpuesto: '2026-03-15', motivoDelImpuesto: 'Lo dijo el contador' };
    const { documento } = await registrar({ ...ligada, ...conMotivo });
    expect(documento.periodo).toBe('2026-03-01');
  });
});
