/**
 * «Me llegó» (ME-LLEGO, B3): lo que nunca se facturará, «No me van a dar factura», ligar a un recibo al que después
 * le dan factura y lo que impide desligar; permisos y auditoría.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import '../modulos/core/contratos/inventarios-por-facturar.contratos.js';
import { busEventos } from '../modulos/core/eventos/bus-eventos.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar, HOY } from './soporte/escenario-de-documentos.js';
import { bien, cuerpoDeLiga, EscenarioDeLigas, mal, RUTA_LIGAS } from './soporte/escenario-de-ligas.js';
import { anotar, PERMISOS_POR_FACTURAR, RUTA_POR_FACTURAR } from './soporte/escenario-de-por-facturar.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let l: EscenarioDeLigas;
/** Quien da de baja no es quien anotó: las bajas siguen la regla de los ajustes sobre lo propio. */
let otraPersona: ClienteApi;
const eventos: Array<Record<string, any>> = [];

beforeAll(async () => {
  busEventos.suscribir('inventarios.baja_por_facturar', (datos) => void eventos.push(datos));
  l = await EscenarioDeLigas.preparar(entorno, 'bajas');
  otraPersona = await crearUsuarioConPermisos(entorno, l.base.cuenta, {
    nombres: 'Contadora',
    apellidos: 'Revisa',
    permisos: [...PERMISOS, 'inventarios.costos.ver'],
  });
});

afterAll(async () => {
  expect(await cuadreDelKardex(l.base.cuenta.empresaId)).toEqual([]);
});

const PERMISOS = [...PERMISOS_POR_FACTURAR, 'inventarios.bodegas.ver', 'inventarios.bodegas.ver-todas'];

const cuerpoDeBaja = (movimientoId: string, claseDeBaja: string, cantidad = '10') => ({
  claveDeIdempotencia: randomUUID(),
  ...{ fecha: HOY, claseDeBaja, motivo: 'No la van a cobrar', soporte: 'Correo del vendedor' },
  renglones: [{ movimientoDeEntradaId: movimientoId, cantidad }],
});

const darDeBaja = (entradaId: string, movimientoId: string, clase: string) =>
  otraPersona.post(`${RUTA_POR_FACTURAR}/${entradaId}/bajas`, cuerpoDeBaja(movimientoId, clase));

const deshacer = (bajaId: string) =>
  otraPersona.post(`${RUTA_POR_FACTURAR}/bajas/${bajaId}/anular`, { motivo: 'Sí la cobran' });

describe('lo que nunca se facturará', () => {
  it('una bonificación baja el costo; deshacerla lo devuelve (caso 21)', async () => {
    const { articuloId, entrada, movimientoId } = await l.entrada();

    await bien(darDeBaja(entrada.id, movimientoId, 'bonificacion'));

    expect(await l.saldo(articuloId)).toMatchObject({ saldoCantidad: '40.0000', saldoValor: '7500.00' });
    const ficha = await l.detalle(entrada.id);
    expect(ficha).toMatchObject({ porFacturar: [{ porFacturar: '30.0000' }], bajas: [{ monto: '2500.00' }] });
    expect(eventos.at(-1)).toMatchObject({ montoCentavos: 250_000, enBodegaCentavos: 250_000, yaSalidoCentavos: 0 });
    await mal(l.propietario.post(`${RUTA_POR_FACTURAR}/${entrada.id}/anular`, { motivo: 'No' }), 'entrada_con_bajas');
    const [rebaja] = await consultar<{ id: string }>(
      'select documento_de_ajuste_id as id from inventarios.cierres_de_entradas_por_facturar where id = $1',
      [ficha.bajas[0].bajaId],
    );
    const directa = l.propietario.post(`/api/inventarios/rebajas-de-costo/${rebaja!.id}/anular`, { motivo: 'No' });
    await mal(directa, 'ajuste_de_una_baja');

    await bien(deshacer(ficha.bajas[0].bajaId));
    expect(await l.saldo(articuloId)).toMatchObject({ saldoValor: '10000.00' });
    expect(await l.detalle(entrada.id)).toMatchObject({ situacion: 'por_facturar', bajas: [] });
    await mal(deshacer(ficha.bajas[0].bajaId), 'baja_ya_deshecha');
  });

  it('un regalo quita la deuda sin tocar el costo y deja auditoría', async () => {
    const { articuloId, entrada, movimientoId } = await l.entrada('11200.00', '10');

    await bien(darDeBaja(entrada.id, movimientoId, 'regalo'));

    expect(await l.saldo(articuloId)).toMatchObject({ saldoValor: '10000.00' });
    expect(await l.detalle(entrada.id)).toMatchObject({ situacion: 'dada_de_baja' });
    const rastro = await consultar(
      "select 1 from core.auditoria where recurso = 'inventarios.bajas-por-facturar' and registro_id = $1",
      [entrada.id],
    );
    expect(rastro).toHaveLength(1);
  });

  it('no se puede con una factura del proveedor esperando, ni más de lo pendiente, ni sin costos.ver', async () => {
    const { e, entrada, movimientoId } = await l.entrada();
    const demas = cuerpoDeBaja(movimientoId, 'regalo', '41');
    await mal(
      otraPersona.post(`${RUTA_POR_FACTURAR}/${entrada.id}/bajas`, demas),
      'devolucion_mayor_que_lo_por_facturar',
    );
    const bodeguero = await crearUsuarioConPermisos(entorno, l.base.cuenta, {
      nombres: 'Bodeguero',
      apellidos: 'Sin Costos',
      permisos: PERMISOS,
    });
    const sinCostos = await bodeguero.post(
      `${RUTA_POR_FACTURAR}/${entrada.id}/bajas`,
      cuerpoDeBaja(movimientoId, 'regalo'),
    );
    expect(sinCostos.estado).toBe(403);

    await mal(
      l.propietario.post(`${RUTA_POR_FACTURAR}/${entrada.id}/bajas`, cuerpoDeBaja(movimientoId, 'regalo')),
      'baja_de_lo_propio',
    );
    await l.factura(e, ['1120.00']);
    await mal(darDeBaja(entrada.id, movimientoId, 'regalo'), 'hay_factura_pendiente');
  });
});

describe('un flete sobre lo que todavía no facturan', () => {
  it('sube su costo, impide anular la entrada y no estorba al ligar', async () => {
    const { e, articuloId, entrada, movimientoId } = await l.entrada();
    await bien(
      l.propietario.post('/api/inventarios/costos-adicionales', {
        ...{ fecha: HOY, soporte: 'Flete del vale', monto: '400.00', base: 'valor' },
        entradas: [{ movimientoDeEntradaId: movimientoId }],
      }),
    );
    const anular = l.propietario.post(`${RUTA_POR_FACTURAR}/${entrada.id}/anular`, { motivo: 'No' });
    await mal(anular, 'recepcion_con_documentos_posteriores');

    const factura = await l.factura(e, ['11200.00']);
    const datos = { movimientoId, cantidad: '40' };
    await bien(l.ligar(cuerpoDeLiga(factura.documentoId, factura.lineaIds[0]!, datos)));

    expect(await l.saldo(articuloId)).toMatchObject({ saldoValor: '10400.00' });
  });
});

describe('«No me van a dar factura»', () => {
  it('a una sociedad le propone recibo y avisa que pida la factura', async () => {
    const { entrada } = await l.entrada();

    const salida = await bien(l.propietario.get(`${RUTA_POR_FACTURAR}/${entrada.id}/sin-factura?total=31000`));

    expect(salida.documento).toBe('recibo');
    expect(salida.avisos.join(' ')).toContain('Pida la factura');
    expect(salida.avisos.join(' ')).toContain('banco');
  });
});

const DOCUMENTOS = '/api/libro-de-compras/documentos';

describe('ligar a un recibo al que después le dan la factura', () => {
  it('se liga al recibo, la factura rebaja el IVA de lo ligado y ya no se desliga', async () => {
    const { e, articuloId, movimientoId } = await l.entrada('11200.00');
    const recibo = await l.factura(e, ['11200.00'], {
      ...{ tipo: 'recibo', serie: null, autorizacionFel: null },
      ...{ motivoFueraDelLibro: 'sin_fel', datosFiscalesDelProveedor: null },
    });
    const datos = { movimientoId, cantidad: '40', motivo: 'Con recibo' };
    const liga = await bien(l.ligar(cuerpoDeLiga(recibo.documentoId, recibo.lineaIds[0]!, datos)));
    expect(await l.saldo(articuloId)).toMatchObject({ saldoValor: '11200.00' });

    const { documento } = await bien(
      l.propietario.post(`${DOCUMENTOS}/${recibo.documentoId}/factura?ensayo=false`, {
        ...{ tipo: 'factura', tipoDte: 'FACT', serie: 'A', numero: '900', autorizacionFel: randomUUID() },
        ...{ nitEmisor: l.nitDe(e), fechaEmision: HOY, fechaRecepcion: HOY, total: '11200.00' },
        datosFiscalesDelProveedor: { regimenIva: 'general', regimenIsr: 'utilidades', esAgenteDeRetencionIva: false },
      }),
    );

    expect(await l.saldo(articuloId)).toMatchObject({ saldoValor: '10000.00' });
    await mal(
      l.propietario.post(`${RUTA_LIGAS}/${liga.ligaId}/anular`, { motivo: 'Era otra' }),
      'liga_que_no_se_deshace',
    );
    const otra = await anotar(e, [{ articuloId, cantidad: '1', monto: '112.00' }]);
    const aLaFactura = cuerpoDeLiga(documento.id, recibo.lineaIds[0]!, {
      movimientoId: otra.porFacturar[0].movimientoId,
      cantidad: '1',
    });
    await mal(l.ligar(aLaFactura), 'factura_de_un_recibo');
  });
});

describe('lo que impide desligar en Cuentas por pagar', () => {
  it('un documento autorizado no se desliga', async () => {
    const { e, articuloId, movimientoId } = await l.entrada();
    const factura = await l.factura(e, ['11200.00']);
    const datos = { movimientoId, cantidad: '40' };
    const liga = await bien(l.ligar(cuerpoDeLiga(factura.documentoId, factura.lineaIds[0]!, datos)));
    const [porPagar] = await consultar<{ id: string }>(
      'select id from cuentas_por_pagar.documentos where documento_id = $1',
      [factura.documentoId],
    );
    const registrar = { documentos: [{ id: porPagar!.id }] };
    await bien(l.propietario.post('/api/cuentas-por-pagar/documentos/registrar', registrar));
    await bien(l.propietario.post('/api/cuentas-por-pagar/documentos/autorizar', { ids: [porPagar!.id] }));

    await mal(
      l.propietario.post(`${RUTA_LIGAS}/${liga.ligaId}/anular`, { motivo: 'Era otra' }),
      'documento_autorizado',
    );
    expect(await l.saldo(articuloId)).toMatchObject({ saldoValor: '10000.00' });
  });
});
