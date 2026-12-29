/**
 * «Me llegó» (ME-LLEGO §11, B3): los casos con cifras. Llegan 40 a Q250.00 sin IVA (Q11,200.00 con él) y 30 ya salieron
 * de la bodega cuando aparece el documento.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import '../modulos/core/contratos/inventarios-por-facturar.contratos.js';
import { busEventos } from '../modulos/core/eventos/bus-eventos.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { fijarVariable } from './soporte/escenario-de-ajustes.js';
import { consultar, HOY, NIT_DE_LA_EMPRESA } from './soporte/escenario-de-documentos.js';
import {
  bien,
  cuerpoDeLiga,
  EscenarioDeLigas,
  ligarConTreintaSalidos,
  RUTA_LIGAS,
  sacar,
} from './soporte/escenario-de-ligas.js';
import { anotar, cuerpoDeDevolucion, RUTA_POR_FACTURAR } from './soporte/escenario-de-por-facturar.js';
import { lineaDeInventario, porRecibir } from './soporte/escenario-de-recepciones.js';

const entorno = usarEntornoApi();
let l: EscenarioDeLigas;
const eventos: Array<Record<string, any>> = [];

beforeAll(async () => {
  busEventos.suscribir('inventarios.baja_por_facturar', (datos) => void eventos.push(datos));
  l = await EscenarioDeLigas.preparar(entorno, 'casos');
});

afterAll(async () => {
  expect(await cuadreDelKardex(l.base.cuenta.empresaId)).toEqual([]);
});

const RECIBO = { tipo: 'recibo', serie: null, autorizacionFel: null };
const FUERA_DEL_LIBRO = { motivoFueraDelLibro: 'sin_fel', datosFiscalesDelProveedor: null };
const CON_IVA = {
  confirmarCambioDeRegimen: true,
  datosFiscalesDelProveedor: { regimenIva: 'general', regimenIsr: 'utilidades', esAgenteDeRetencionIva: false },
};
const PEQUENO = {
  tipo: 'factura_pequeno_contribuyente',
  confirmarCambioDeRegimen: true,
  datosFiscalesDelProveedor: {
    regimenIva: 'pequeno_contribuyente',
    regimenIsr: 'utilidades',
    esAgenteDeRetencionIva: false,
  },
};

const desligar = (ligaId: string) => bien(l.propietario.post(`${RUTA_LIGAS}/${ligaId}/anular`, { motivo: 'Era otra' }));

describe('a dónde va la diferencia (casos 4 a 9, 17, 19 y 25)', () => {
  const casos = [
    {
      caso: '4 y 5: factura a Q255',
      regimen: 'general',
      total: '11424.00',
      cambios: {},
      ajuste: { enBodega: '50.00', yaSalido: '150.00' },
      valor: '2550.00',
    },
    {
      caso: '6: factura a Q245',
      regimen: 'general',
      total: '10976.00',
      cambios: {},
      ajuste: { enBodega: '-50.00', yaSalido: '-150.00' },
      valor: '2450.00',
    },
    {
      caso: '7: sin crédito, factura de Q11,424',
      regimen: 'pequeno_contribuyente',
      total: '11424.00',
      cambios: PEQUENO,
      ajuste: { enBodega: '56.00', yaSalido: '168.00' },
      valor: '2856.00',
    },
    {
      caso: '8: estimó con crédito y factura un pequeño',
      regimen: 'general',
      total: '11200.00',
      cambios: PEQUENO,
      ajuste: { enBodega: '300.00', yaSalido: '900.00' },
      valor: '2800.00',
    },
    {
      caso: '9: estimó sin crédito y trae IVA',
      regimen: 'pequeno_contribuyente',
      total: '11200.00',
      cambios: CON_IVA,
      ajuste: { enBodega: '-300.00', yaSalido: '-900.00' },
      valor: '2500.00',
    },
    {
      caso: '17: recibo de Q11,200',
      regimen: 'general',
      total: '11200.00',
      cambios: { ...RECIBO, ...FUERA_DEL_LIBRO },
      ajuste: { enBodega: '300.00', yaSalido: '900.00' },
      valor: '2800.00',
    },
    {
      caso: '19: recibo de Q10,000',
      regimen: 'general',
      total: '10000.00',
      cambios: { ...RECIBO, ...FUERA_DEL_LIBRO },
      ajuste: { enBodega: '0.00', yaSalido: '0.00' },
      valor: '2500.00',
    },
  ];

  it.each(casos)('caso $caso', async ({ regimen, total, cambios, ajuste, valor }) => {
    const { articuloId, liga, antes } = await ligarConTreintaSalidos(l, regimen, { total, cambios });

    expect(liga.ajuste).toEqual(ajuste);
    expect(await l.saldo(articuloId)).toMatchObject({ saldoCantidad: '10.0000', saldoValor: valor });
    await desligar(liga.ligaId);
    expect(await l.saldo(articuloId)).toMatchObject({ saldoCantidad: '10.0000', saldoValor: antes });
  });

  it('caso 18: tras el recibo llega la factura y queda como si se hubiera ligado la factura', async () => {
    const { e, articuloId, documento } = await ligarConTreintaSalidos(l, 'general', {
      total: '11200.00',
      cambios: { ...RECIBO, ...FUERA_DEL_LIBRO },
    });

    await bien(
      l.propietario.post(`/api/libro-de-compras/documentos/${documento.documentoId}/factura?ensayo=false`, {
        ...{ tipo: 'factura', tipoDte: 'FACT', serie: 'A', numero: '1800', autorizacionFel: randomUUID() },
        ...{ nitEmisor: l.nitDe(e), fechaEmision: HOY, fechaRecepcion: HOY, total: '11200.00' },
        datosFiscalesDelProveedor: { regimenIva: 'general', regimenIsr: 'utilidades', esAgenteDeRetencionIva: false },
      }),
    );

    expect(await l.saldo(articuloId)).toMatchObject({ saldoCantidad: '10.0000', saldoValor: '2500.00' });
    const [salido] = await consultar<{ costo: string }>(
      `select sum(-costo_total) as costo from inventarios.movimientos
        where articulo_id = $1 and tipo = 'salida' and vigente`,
      [articuloId],
    );
    expect(salido!.costo).toBe('7500.00');
  });
});

describe('cantidades distintas (casos 10 a 12, 15 y 16)', () => {
  it('caso 10: dos facturas de una entrada, a 255 y a 245', async () => {
    const { e, articuloId, movimientoId } = await l.entrada();
    const ligar = async (total: string, cantidad: string) => {
      const factura = await l.factura(e, [total]);
      const datos = { movimientoId, cantidad, motivo: 'Precio' };
      const cuerpo = cuerpoDeLiga(factura.documentoId, factura.lineaIds[0]!, datos);
      cuerpo.lineas[0]!.entradas = [{ movimientoId, cantidad } as { movimientoId: string }];
      return (await bien(l.ligar(cuerpo))).renglones[0];
    };

    expect(await ligar('7140.00', '25')).toMatchObject({ costoRecibido: '6250.00', costoFacturado: '6375.00' });
    expect(await ligar('4116.00', '15')).toMatchObject({ costoRecibido: '3750.00', costoFacturado: '3675.00' });
    expect(await l.saldo(articuloId)).toMatchObject({ saldoValor: '10050.00' });
  });

  it('caso 11: dos vales y una sola factura', async () => {
    const e = await l.proveedor();
    const articuloId = await l.articulo();
    const uno = await anotar(e, [{ articuloId, cantidad: '10', monto: '2800.00' }]);
    const dos = await anotar(e, [{ articuloId, cantidad: '20', monto: '5644.80' }]);
    const factura = await l.factura(e, ['8433.60']);
    const entradas = [uno, dos].map((x) => ({ movimientoId: x.porFacturar[0].movimientoId as string }));

    const liga = await bien(
      l.ligar({
        documentoDeCompraId: factura.documentoId,
        lineas: [{ lineaId: factura.lineaIds[0]!, cantidadFacturada: '30', entradas }],
      }),
    );

    expect(liga.renglones).toMatchObject([{ costoRecibido: '2500.00' }, { costoRecibido: '5040.00' }]);
    expect(await l.saldo(articuloId)).toMatchObject({ saldoCantidad: '30.0000', saldoValor: '7530.00' });
  });

  it('caso 12: llegan 38 y facturan 40: lo que no llegó queda en el puente', async () => {
    const { e, articuloId, movimientoId } = await l.entrada('10640.00', '38');
    const factura = await l.factura(e, ['11424.00']);
    const datos = { movimientoId, cantidad: '40', motivo: 'Subió' };

    const liga = await bien(l.ligar(cuerpoDeLiga(factura.documentoId, factura.lineaIds[0]!, datos)));

    expect(liga.renglones).toMatchObject([{ costoRecibido: '9500.00', costoFacturado: '9690.00' }]);
    expect(await l.saldo(articuloId)).toMatchObject({ saldoValor: '9690.00' });
    expect(await porRecibir(e)).toEqual(
      expect.arrayContaining([expect.objectContaining({ lineaId: factura.lineaIds[0], pendiente: '510.00' })]),
    );
  });

  it('casos 15 y 16: con 5 devueltos, la factura de 35 cuadra y la de 40 deja 1,275 hasta su nota', async () => {
    const devolverCinco = async () => {
      const llegada = await l.entrada();
      const cuerpo = cuerpoDeDevolucion(llegada.movimientoId, '5');
      await bien(l.propietario.post(`${RUTA_POR_FACTURAR}/${llegada.entrada.id}/devoluciones`, cuerpo));
      return llegada;
    };
    const ligar = async (llegada: Awaited<ReturnType<typeof devolverCinco>>, total: string, cantidad: string) => {
      const factura = await l.factura(llegada.e, [total]);
      const datos = { movimientoId: llegada.movimientoId, cantidad, motivo: 'Subió' };
      const liga = await bien(l.ligar(cuerpoDeLiga(factura.documentoId, factura.lineaIds[0]!, datos)));
      return { factura, renglon: liga.renglones[0] };
    };

    const justa = await ligar(await devolverCinco(), '9996.00', '35');
    expect(justa.renglon).toMatchObject({ costoRecibido: '8750.00', costoFacturado: '8925.00' });

    const llegada = await devolverCinco();
    const demas = await ligar(llegada, '11424.00', '40');
    expect(demas.renglon).toMatchObject({ costoRecibido: '8750.00', costoFacturado: '8925.00' });
    const pendiente = async () =>
      (await porRecibir(llegada.e)).find((x) => x.lineaId === demas.factura.lineaIds[0])?.pendiente;
    expect(await pendiente()).toBe('1275.00');
    const nota = await l.factura(llegada.e, ['1428.00'], {
      ...{ tipo: 'nota_de_credito', serie: 'N', documentoAfectadoId: demas.factura.documentoId },
      lineas: [lineaDeInventario(llegada.e, '1428.00', { esInventario: false })],
    });
    const resto = { causa: 'nota_de_credito', monto: '1275.00', motivo: 'No llegó' };
    const ruta = `/api/inventarios/por-recibir/${demas.factura.lineaIds[0]}/descartar-resto`;
    await bien(l.propietario.post(ruta, { ...resto, lineaCompensadaId: nota.lineaIds[0]! }));
    expect(await pendiente()).toBeUndefined();
  });
});

describe('factura especial, bonificación y anular lo ligado (casos 20 y 21)', () => {
  it('caso 20: a una persona individual se le propone factura especial y se le pagan Q9,500', async () => {
    const persona = { tipo: 'individual', nombres: 'Juan', apellidos: 'Pérez Tzoc', razonSocial: undefined };
    const e = await l.proveedor('general', persona);
    const articuloId = await l.articulo();
    const entrada = await anotar(e, [{ articuloId, cantidad: '40', monto: '11200.00' }]);
    const ruta = `${RUTA_POR_FACTURAR}/${entrada.id}/sin-factura?total=11200`;
    expect((await bien(l.propietario.get(ruta))).documento).toBe('factura_especial');
    const especial = await l.factura(e, ['11200.00'], {
      ...{ tipo: 'factura_especial', tipoDte: 'FESP', datosFiscalesDelProveedor: null },
      ...{ nitEmisor: NIT_DE_LA_EMPRESA, nitReceptor: l.nitDe(e) },
    });
    const datos = { movimientoId: entrada.porFacturar[0].movimientoId as string, cantidad: '40' };

    await bien(l.ligar(cuerpoDeLiga(especial.documentoId, especial.lineaIds[0]!, datos)));

    expect(await l.saldo(articuloId)).toMatchObject({ saldoValor: '10000.00' });
    const [porPagar] = await consultar<{ total: string; retenciones: string }>(
      'select total, retenciones from cuentas_por_pagar.documentos where documento_id = $1',
      [especial.documentoId],
    );
    // IVA retenido 1,200 e ISR 500: se pagan 9,500.
    expect(porPagar).toEqual({ total: '11200.00', retenciones: '1700.00' });
  });

  it('caso 21: la bonificación de 2 sacos baja Q125 en bodega y Q375 en lo que salió', async () => {
    const { e, articuloId, entrada, movimientoId } = await l.entrada();
    await sacar(l, e, { articuloId, cantidad: '30' });
    const clave = 'inventarios.ajustes.aprobar_lo_propio';
    await fijarVariable(entorno, l.base, { clave, valor: true });

    await bien(
      l.propietario.post(`${RUTA_POR_FACTURAR}/${entrada.id}/bajas`, {
        ...{ fecha: HOY, claseDeBaja: 'bonificacion', motivo: 'Dos de regalo', soporte: 'Vale 9' },
        renglones: [{ movimientoDeEntradaId: movimientoId, cantidad: '2' }],
      }),
    );

    expect(await l.saldo(articuloId)).toMatchObject({ saldoCantidad: '10.0000', saldoValor: '2375.00' });
    expect(eventos.at(-1)).toMatchObject({ enBodegaCentavos: 12_500, yaSalidoCentavos: 37_500 });
  });

  it('un documento con entradas ligadas no se anula en el libro hasta desligarlo', async () => {
    const { documento, liga } = await ligarConTreintaSalidos(l, 'general', { total: '11200.00' });
    const anular = () =>
      l.propietario.post(`/api/libro-de-compras/documentos/${documento.documentoId}/anular`, {
        causa: 'error_de_captura',
        motivo: 'Mal anotada',
      });

    expect((await anular()).estado).toBe(422);
    await desligar(liga.ligaId);
    expect((await anular()).estado).toBe(200);
  });
});
