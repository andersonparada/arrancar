/**
 * MM-C6: lo que Cuentas por pagar responde a Multimoneda (§9.2): las partidas en moneda extranjera (cargos y notas, con sus
 * liquidaciones) y las operaciones con tipo por revisar. Se pregunta por el mediador, como lo hace el reporte del diferencial.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { TipoDeCambio } from '../modulos/core/compartido/dominio/tipo-de-cambio.js';
import '../modulos/core/contratos/multimoneda.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { calcularDiferencial } from '../modulos/multimoneda/dominio/calcular-diferencial.js';
import { PagosEnDolares } from './soporte/cuentas-por-pagar-en-dolares.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar, haceDias, HOY } from './soporte/escenario-de-documentos.js';

const RUTA = '/api/cuentas-por-pagar';
const entorno = usarEntornoApi();
const MES = { desde: haceDias(5), hasta: HOY };
const DESPUES = { desde: haceDias(-1), hasta: haceDias(-30) };
let d: PagosEnDolares;
let operador: Operador;

beforeAll(async () => {
  d = await PagosEnDolares.preparar(entorno, 'cxpmmpartidas');
  const { cuentaId, empresaId } = d.e.mundo.escenario.cuenta;
  const [fila] = await consultar<{ usuario_id: string }>(
    'select usuario_id from core.empresa_usuarios where empresa_id = $1 order by creado_en limit 1',
    [empresaId],
  );
  operador = { usuarioId: fila!.usuario_id, cuentaId, empresaId, esSuperacceso: false };
});

afterAll(() => PagosEnDolares.limpiar());

const preguntar = async <
  T extends 'multimoneda.partidas_en_moneda_extranjera' | 'multimoneda.operaciones_con_tipo_por_revisar',
>(
  pregunta: T,
  rango: { desde: string; hasta: string },
) => {
  const respuestas = await dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, () =>
    mediador.preguntarATodos(operador, pregunta, rango),
  );
  return respuestas.filter(({ modulo }) => modulo === 'cuentas-por-pagar').flatMap(({ respuesta }) => respuesta);
};

const partidasEn = async (rango = MES) => {
  const respuestas = await preguntar('multimoneda.partidas_en_moneda_extranjera', rango);
  return respuestas.flatMap((respuesta) => ('partidas' in respuesta ? respuesta.partidas : []));
};

const operacionesEn = async (rango = MES) => {
  const respuestas = await preguntar('multimoneda.operaciones_con_tipo_por_revisar', rango);
  return respuestas.flatMap((respuesta) => ('operaciones' in respuesta ? respuesta.operaciones : []));
};

const idDelCargo = async (libroId: string) => (await d.e.mundo.documentos.fila(libroId))!.id;
const pagar = (cuerpo: Record<string, unknown>) => d.e.pagar(cuerpo);

describe('las partidas en moneda extranjera', () => {
  it('un cargo en dólares con un pago: valor original sin la retención, saldos y liquidación', async () => {
    const { proveedor, cargo } = await d.proveedorConCargo();
    const pago = await pagar(d.chequeEnDolares(proveedor.proveedorId, [{ cargoId: cargo, monto: '300.00' }]));
    expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);

    const partida = (await partidasEn()).find(({ registroId }) => registroId === cargo)!;

    expect(partida).toMatchObject({
      modulo: 'cuentas-por-pagar',
      recurso: 'cuentas-por-pagar.documentos',
      moneda: 'USD',
      monetaria: true,
      naturaleza: 'cuenta_por_pagar',
      sentido: 'pasivo',
      forma: 'partida',
      fechaDeOrigen: haceDias(3),
      montoOriginalCentavos: 110200,
      valorOriginalEnQuetzalesCentavos: 826500,
      saldoAlInicioCentavos: 0,
      saldoAlFinalCentavos: 80200,
      ruta: `/cuentas-por-pagar/documentos/${cargo}`,
    });
    expect(partida.liquidaciones).toEqual([
      { fecha: HOY, montoCentavos: 30000, enQuetzalesCentavos: 225000, clase: 'pago' },
    ]);
  });

  it('un pago anulado no deja liquidación y el saldo vuelve al original', async () => {
    const { proveedor, cargo } = await d.proveedorConCargo();
    const pago = (await pagar(d.chequeEnDolares(proveedor.proveedorId, [{ cargoId: cargo, monto: '100.00' }]))).cuerpo;
    await d.e.propietario().post(`${RUTA}/pagos/${pago.id}/anular`, { motivo: 'Error de prueba' });

    const partida = (await partidasEn()).find(({ registroId }) => registroId === cargo)!;

    expect(partida.liquidaciones).toEqual([]);
    expect(partida.saldoAlFinalCentavos).toBe(110200);
  });

  it('un pago anterior al rango que se anula y se sustituye con fecha anterior a la anulación: el diferencial lo acepta', async () => {
    const { proveedor, cargo } = await d.proveedorConCargo();
    const completo = [{ cargoId: cargo, monto: '1102.00' }];
    const viejo = await pagar(d.notaEnDolares(proveedor.proveedorId, completo, { fecha: haceDias(3) }));
    expect(viejo.estado, JSON.stringify(viejo.cuerpo)).toBe(201);
    await d.e.propietario().post(`${RUTA}/pagos/${viejo.cuerpo.id}/anular`, { motivo: 'Error de prueba' });
    const nuevo = await pagar(
      d.chequeEnDolares(proveedor.proveedorId, completo, { fecha: haceDias(1), confirmarTipoAnterior: true }),
    );
    expect(nuevo.estado, JSON.stringify(nuevo.cuerpo)).toBe(201);
    const rango = { desde: haceDias(2), hasta: HOY };

    const partida = (await partidasEn(rango)).find(({ registroId }) => registroId === cargo)!;
    const tipos = new Map([['USD', { inicio: TipoDeCambio.crear('7.5'), cierre: TipoDeCambio.crear('7.8') }]]);

    expect(partida).toMatchObject({ saldoAlInicioCentavos: 0, saldoAlFinalCentavos: 0 });
    expect(partida.liquidaciones!.map(({ montoCentavos }) => montoCentavos)).toEqual([-110200, 110200]);
    expect(() =>
      calcularDiferencial({ metodo: 'acumulativo', partidas: [partida], tipos, desde: rango.desde }),
    ).not.toThrow();
  });

  it('una nota en dólares liquida la factura (clase nota) y es una partida de saldo a favor', async () => {
    const { documentos, escenario } = d.e.mundo;
    const facturaId = await documentos.registrar({
      ...{ moneda: 'USD', proveedorId: escenario.proveedorId },
      lineas: [{ conceptoId: escenario.conceptoId, total: '600.00' }],
    });
    const notaId = await documentos.registrarNota('NCRE', facturaId, { total: '500.00', moneda: 'USD' });
    const [factura, nota] = [await idDelCargo(facturaId), await idDelCargo(notaId)];

    const partidas = await partidasEn();

    const deLaFactura = partidas.find(({ registroId }) => registroId === factura)!;
    const deLaNota = partidas.find(({ registroId }) => registroId === nota)!;
    expect(deLaFactura.liquidaciones).toEqual([
      { fecha: HOY, montoCentavos: 50000, enQuetzalesCentavos: 375000, clase: 'nota' },
    ]);
    expect(deLaNota).toMatchObject({ naturaleza: 'saldo_a_favor', sentido: 'activo', montoOriginalCentavos: 50000 });
    expect(deLaNota).toMatchObject({ valorOriginalEnQuetzalesCentavos: 375000, saldoAlFinalCentavos: 0 });
    expect(deLaNota.liquidaciones).toEqual([
      { fecha: HOY, montoCentavos: 50000, enQuetzalesCentavos: 375000, clase: 'nota' },
    ]);
  });

  it('los cargos en quetzales no se informan', async () => {
    const { cargo } = await d.cargo(await d.e.mundo.unProveedor(), { moneda: 'GTQ' });

    const partidas = await partidasEn();

    expect(partidas.some(({ registroId }) => registroId === cargo)).toBe(false);
    expect(partidas.every(({ moneda }) => moneda === 'USD')).toBe(true);
  });

  it('en un mes posterior el cargo ya existía: parte del saldo y las cuentas cuadran', async () => {
    const { proveedor, cargo } = await d.proveedorConCargo();
    await pagar(d.chequeEnDolares(proveedor.proveedorId, [{ cargoId: cargo, monto: '300.00' }]));

    const partida = (await partidasEn(DESPUES)).find(({ registroId }) => registroId === cargo)!;

    expect(partida).toMatchObject({ saldoAlInicioCentavos: 80200, saldoAlFinalCentavos: 80200, liquidaciones: [] });
  });

  it('lo informado lo acepta el cálculo del diferencial (el saldo inicial menos lo liquidado es el final)', async () => {
    const tipos = new Map([['USD', { inicio: TipoDeCambio.crear('7.5'), cierre: TipoDeCambio.crear('7.8') }]]);

    for (const rango of [MES, DESPUES]) {
      const partidas = await partidasEn(rango);
      const lineas = calcularDiferencial({ metodo: 'acumulativo', partidas, tipos, desde: rango.desde });
      expect(lineas.length).toBeGreaterThan(0);
    }
  });
});

describe('las operaciones con tipo por revisar', () => {
  it('informa los pagos de la misma moneda con el tipo guardado; no los cruzados ni los anulados', async () => {
    const { proveedor, cargo } = await d.proveedorConCargo();
    const misma = (await pagar(d.chequeEnDolares(proveedor.proveedorId, [{ cargoId: cargo, monto: '100.00' }]))).cuerpo;
    const cruzado = (
      await pagar(d.e.nota(proveedor.proveedorId, [{ cargoId: cargo, monto: '100.00' }], { tipoDeCambio: '7.7' }))
    ).cuerpo;
    const anulado = (await pagar(d.chequeEnDolares(proveedor.proveedorId, [{ cargoId: cargo, monto: '50.00' }])))
      .cuerpo;
    await d.e.propietario().post(`${RUTA}/pagos/${anulado.id}/anular`, { motivo: 'Error de prueba' });

    const operaciones = await operacionesEn();

    const delPago = operaciones.find(({ registroId }) => registroId === misma.id)!;
    expect(delPago).toMatchObject({
      modulo: 'cuentas-por-pagar',
      recurso: 'cuentas-por-pagar.pagos',
      moneda: 'USD',
      fecha: HOY,
      fechaDelTipoDeCambio: HOY,
      montoEnMonedaCentavos: 10000,
      montoEnQuetzalesCentavos: 75000,
      ruta: `/cuentas-por-pagar/pagos/${misma.id}`,
    });
    expect(Number(delPago.tipoDeCambio)).toBe(7.5);
    expect(operaciones.some(({ registroId }) => registroId === cruzado.id)).toBe(false);
    expect(operaciones.some(({ registroId }) => registroId === anulado.id)).toBe(false);
  });

  it('informa el pago cruzado sin tipo acordado (su tipo es el de referencia) y no el que lleva tipo acordado', async () => {
    const { proveedor, cargo } = await d.proveedorConCargo();
    const sinAcordar = (await pagar(d.e.nota(proveedor.proveedorId, [{ cargoId: cargo, monto: '100.00' }]))).cuerpo;
    const acordado = (
      await pagar(d.e.nota(proveedor.proveedorId, [{ cargoId: cargo, monto: '100.00' }], { tipoDeCambio: '7.7' }))
    ).cuerpo;
    expect(sinAcordar.monedaDeLosCargos, JSON.stringify(sinAcordar)).toBe('USD');

    const operaciones = await operacionesEn();

    expect(operaciones.some(({ registroId }) => registroId === sinAcordar.id)).toBe(true);
    expect(operaciones.some(({ registroId }) => registroId === acordado.id)).toBe(false);
  });

  it('no informa los pagos de nota ligada, que guardan el tipo de la nota, ni las diferencias que nacen de un pago', async () => {
    const { proveedor, cargo } = await d.proveedorConCargo();
    const propietario = d.e.propietario();
    const nota = await propietario.post('/api/bancos/notas', {
      ...{ cuentaBancariaId: d.cuentaEnDolares.id, tipo: 'debito', fecha: HOY, monto: '500.00' },
      ...{ referencia: 'Débito del banco', beneficiario: 'Aseguradora Prueba', observaciones: null },
      marcarParaCuentasPorPagar: true,
    });
    const ligada = await propietario.post(`${RUTA}/pagos/ligar`, {
      ...{ forma: 'nota_ligada', movimientoId: nota.cuerpo.id, proveedorId: proveedor.proveedorId },
      aplicaciones: [{ cargoId: cargo, monto: '200.00' }],
    });
    expect(ligada.estado, JSON.stringify(ligada.cuerpo)).toBe(201);
    const otro = await d.proveedorConCargo();
    const conDiferencia = await pagar(
      d.chequeEnDolares(otro.proveedor.proveedorId, [{ cargoId: otro.cargo, monto: '1101.99' }], {
        diferencias: [{ cargoId: otro.cargo, monto: '0.01' }],
      }),
    );
    expect(conDiferencia.estado, JSON.stringify(conDiferencia.cuerpo)).toBe(201);
    const [ajuste] = await consultar<{ id: string }>(
      'select id from cuentas_por_pagar.ajustes_de_saldo where pago_id = $1',
      [conDiferencia.cuerpo.id],
    );

    const operaciones = await operacionesEn();

    expect(operaciones.some(({ registroId }) => registroId === ligada.cuerpo.id)).toBe(false);
    expect(operaciones.some(({ registroId }) => registroId === ajuste!.id)).toBe(false);
    expect(operaciones.some(({ registroId }) => registroId === conDiferencia.cuerpo.id)).toBe(true);
  });

  it('informa las aplicaciones de notas en dólares', async () => {
    const { documentos, escenario } = d.e.mundo;
    const facturaId = await documentos.registrar({
      ...{ moneda: 'USD', proveedorId: escenario.proveedorId },
      lineas: [{ conceptoId: escenario.conceptoId, total: '600.00' }],
    });
    await documentos.registrarNota('NCRE', facturaId, { total: '200.00', moneda: 'USD' });
    const factura = await idDelCargo(facturaId);

    const operaciones = await operacionesEn();

    const aplicacion = operaciones.find(({ ruta }) => ruta === `/cuentas-por-pagar/documentos/${factura}`)!;
    expect(aplicacion).toMatchObject({
      recurso: 'cuentas-por-pagar.documentos',
      moneda: 'USD',
      montoEnMonedaCentavos: 20000,
    });
    expect(aplicacion).toMatchObject({ montoEnQuetzalesCentavos: 150000 });
  });

  it('fuera del rango no informa nada', async () => {
    expect(await operacionesEn(DESPUES)).toEqual([]);
  });
});

describe('por las rutas reales de Multimoneda (sin unidad de trabajo de quien pregunta)', () => {
  it('el diferencial y la lista por revisar responden 200 con Cuentas por pagar activo', async () => {
    const { proveedor, cargo } = await d.proveedorConCargo();
    await pagar(d.chequeEnDolares(proveedor.proveedorId, [{ cargoId: cargo, monto: '300.00' }]));
    const propietario = d.e.propietario();
    const mes = '2026-11';
    const cierre = await entorno.soporte.post('/api/tipos-de-cambio', {
      ...{ moneda: 'USD', fecha: '2026-11-30', referencia: '7.5', motivo: 'Cierre de la prueba de rutas' },
    });
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(201);

    const diferencial = await propietario.get(`/api/multimoneda/diferencial?mes=${mes}`);
    const porRevisar = await propietario.get(
      `/api/multimoneda/diferencial/por-revisar?desde=${MES.desde}&hasta=${MES.hasta}`,
    );

    expect(diferencial.estado, JSON.stringify(diferencial.cuerpo)).toBe(200);
    expect(porRevisar.estado, JSON.stringify(porRevisar.cuerpo)).toBe(200);
  });
});
