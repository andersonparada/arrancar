/**
 * CXC-6d A: «Otro cargo» es una deuda sin factura. Se cobra con recibo de pago, no la rebaja una nota, no liquida un
 * anticipo de servicio en una empresa inscrita y su castigo no se ofrece como deducible.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  condicionConFactura,
  condicionConNotas,
  condicionDeControl,
} from '../modulos/cuentas-por-cobrar/infraestructura/persistencia/clase-del-documento.sql.js';
import { admiteNotas, esDeControl, tieneFactura } from '../modulos/cuentas-por-cobrar/dominio/clase-del-cargo.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA } from './soporte/escenario-de-cobros.js';
import {
  cargarSaldo,
  fijarElInicio,
  RUTA_DE_SALDOS_DE_CLIENTES,
  solicitudDeSaldo,
} from './soporte/escenario-de-saldos-de-clientes.js';
import { plantillaDeSaldosLlena, importarSaldos } from './soporte/excel-de-saldos-de-clientes.js';

const REPORTES = `${RUTA_DE_CARTERA}/reportes`;
const APERTURA = `${RUTA_DE_CARTERA}/cobros/apertura`;
const entorno = usarEntornoApi();
let e: EscenarioDeCobrosApi;
let numero = 0;

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'cxcotrocargo');
  await fijarElInicio(e.escenario.cuenta);
});

const cargar = (cambios: Record<string, unknown> = {}) =>
  cargarSaldo(e.propietario, solicitudDeSaldo(e.clienteId, { numero: String((numero += 1)), ...cambios }));
const otroCargo = (monto = '1000.00') => cargar({ tipo: 'otro_cargo', total: monto, saldoPendiente: monto });
const deposito = (monto: string, extra: Record<string, unknown>) =>
  e.cobrar({
    forma: 'deposito',
    medio: 'transferencia',
    cuentaBancariaId: e.cuentaBancariaId,
    monto,
    ...extra,
  });
const apertura = (aplicaciones: Array<{ cargoId: string; monto: string }>) =>
  e.propietario.post(APERTURA, { clienteId: e.clienteId, aplicaciones, motivo: 'Cobrado antes' });
const anticipoDeServicio = async () => {
  const cobro = await deposito('800.00', {
    aplicaciones: [],
    claseDelSaldoAFavor: 'cobro',
    anticipo: { naturaleza: 'servicio', fechaPactadaDePrestacion: '2026-01-02' },
  });
  expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
  return cobro.cuerpo.id as string;
};

describe('la gemela SQL de las tres preguntas', () => {
  it('responde lo mismo que el dominio en cada tipo', async () => {
    const tipos = ['factura', 'factura_cambiaria', 'nota_de_debito', 'comprobante_interno', 'otro_cargo'];
    const filas = await comoPropietario<{ tipo: string; control: boolean; factura: boolean; notas: boolean }>(
      `select t.tipo, (${condicionDeControl('t.tipo')}) as control, (${condicionConFactura('t.tipo')}) as factura,
         (${condicionConNotas('t.tipo')}) as notas from unnest($1::text[]) as t(tipo)`,
      [tipos],
    );
    expect(filas).toEqual(
      tipos.map((tipo) => ({
        tipo,
        control: esDeControl({ tipo }),
        factura: tieneFactura({ tipo }),
        notas: admiteNotas({ tipo }),
      })),
    );
  });
});

describe('«Otro cargo» es una deuda sin factura', () => {
  it('pide recibos separados de la factura, y el suyo es de pago', async () => {
    const otro = await otroCargo();
    const factura = await cargar({ total: '500.00', saldoPendiente: '500.00' });
    const juntos = [
      { cargoId: otro, monto: '1000.00' },
      { cargoId: factura, monto: '500.00' },
    ];
    const rechazo = await deposito('1500.00', { aplicaciones: juntos });
    expect(rechazo.cuerpo.error.codigo).toBe('recibos_de_dos_clases');
    const cobro = await deposito('1000.00', { aplicaciones: [juntos[0]] });
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
    expect(cobro.cuerpo.claseDeRecibo).toBe('pago_de_control');
    const reporte = await e.propietario.get(`${REPORTES}/cobros-realizados?clase=control`);
    expect(reporte.cuerpo.totales.cobrado, JSON.stringify(reporte.cuerpo)).toBe('1000.00');
  });

  it('no liquida el anticipo de un servicio aplicado con un cruce', async () => {
    const otro = await otroCargo('800.00');
    const cobroId = await anticipoDeServicio();
    const cruce = await e.propietario.post(`${RUTA_DE_CARTERA}/cobros/${cobroId}/cruzar`, {
      cargoId: otro,
      monto: '800.00',
      motivo: 'El cliente lo pidió',
    });
    expect(cruce.estado, JSON.stringify(cruce.cuerpo)).toBeLessThan(300);
    const reporte = await e.propietario.get(`${REPORTES}/anticipos-de-servicio-vencidos`);
    expect(reporte.cuerpo.total, JSON.stringify(reporte.cuerpo)).toBe('800.00');
  });

  it('no la rebaja una nota de crédito inicial', async () => {
    const nota = await cargar({ tipo: 'nota_de_credito', total: '50.00', saldoPendiente: '50.00' });
    const otro = await otroCargo('100.00');
    const rechazo = await e.propietario.post(`${RUTA_DE_CARTERA}/abonos/${nota}/aplicar`, {
      aplicaciones: [{ cargoId: otro, monto: '10.00' }],
    });
    expect(rechazo.cuerpo.error).toMatchObject({
      codigo: 'nota_sin_factura_que_corregir',
      mensaje: 'Esta nota corrige una factura. Aplíquela a una factura o devuélvala al cliente.',
    });
  });

  it('su castigo advierte que no se trate como deducible mientras no esté documentado', async () => {
    const otro = await otroCargo('100.00');
    const propuesta = await e.propietario.get(`${RUTA_DE_CARTERA}/castigos/propuesta?cargoId=${otro}`);
    expect(propuesta.cuerpo, JSON.stringify(propuesta.cuerpo)).toMatchObject({
      avisos: ['No lo trate como deducible mientras no esté documentado y declarado; consulte a su contador.'],
      avisoDeIsr: null,
    });
  });

  it('el Excel lo llama «(sin factura)» y sigue aceptando «Otro cargo» al importar', async () => {
    const fila = {
      Número: 'X-1',
      'Fecha de emisión': '01/12/2025',
      Total: 90,
      'Saldo pendiente': 90,
    };
    const [{ nombre }] = (await comoPropietario<{ nombre: string }>(
      `select t.nombre_mostrar as nombre from terceros.clientes c join terceros.terceros t on t.id = c.tercero_id
       where c.id = $1`,
      [e.clienteId],
    )) as [{ nombre: string }];
    const libro = await plantillaDeSaldosLlena(e.propietario, [
      { ...fila, Cliente: nombre, Tipo: 'Otro cargo' },
      { ...fila, Cliente: nombre, Número: 'X-2', Tipo: 'Otro cargo (sin factura)' },
    ]);
    const importado = await importarSaldos(e.propietario, libro);
    expect(importado.cuerpo.errores, JSON.stringify(importado.cuerpo)).toEqual([]);
    expect((await e.propietario.get(RUTA_DE_SALDOS_DE_CLIENTES)).estado).toBe(200);
  });
});

describe('la cuenta de apertura con «Otro cargo»', () => {
  it('toma su clase y no la mezcla con una factura', async () => {
    const otro = await otroCargo('100.00');
    const factura = await cargar({ total: '100.00', saldoPendiente: '100.00' });
    const carga = `/api/empresas/${e.escenario.cuenta.empresaId}/carga-inicial`;
    const cerrada = await e.propietario.post(`${carga}/cerrar`, { motivo: 'Listo' });
    expect(cerrada.estado, JSON.stringify(cerrada.cuerpo)).toBeLessThan(300);
    const juntos = await apertura([
      { cargoId: otro, monto: '10.00' },
      { cargoId: factura, monto: '10.00' },
    ]);
    expect(juntos.cuerpo.error.codigo).toBe('recibos_de_dos_clases');
    const solo = await apertura([{ cargoId: otro, monto: '10.00' }]);
    expect(solo.estado, JSON.stringify(solo.cuerpo)).toBe(201);
    expect(solo.cuerpo.claseDeRecibo).toBe('pago_de_control');
  });
});
