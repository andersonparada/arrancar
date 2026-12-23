/**
 * CXC-5: un cheque cobrado sin caja ni banco (empresa sin Bancos) y rechazado: sale de «Valores por depositar», la
 * factura vuelve a deber y vuelve a quedar sin procesar en Libro de ventas.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import {
  documentoDeVentaDePrueba,
  prepararEscenarioDeVentas,
  RUTA_DOCUMENTOS_DE_VENTA as RUTA_LIBRO,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';
import { fijarTopeDeCobroDirecto, P } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
const RUTA = `/api/${P}`;
let e: EscenarioDeVentas;

beforeAll(async () => {
  e = await prepararEscenarioDeVentas(entorno, 'chequesdirectos', [
    'terceros',
    'libro-de-compras',
    'libro-de-ventas',
    'cuentas-por-cobrar',
  ]);
  await fijarTopeDeCobroDirecto(entorno, e.cuenta.empresaId, 1000);
});

const propietario = () => e.cuenta.propietario;
const reporte = async () =>
  (await propietario().get(`${RUTA}/reportes/cobrado-sin-caja-ni-banco?desde=${HOY}&hasta=${HOY}`)).cuerpo;
const enElLibro = async (id: string) => {
  const { cuerpo } = await propietario().get(`${RUTA_LIBRO}/${id}`);
  return (cuerpo.documento ?? cuerpo) as { procesado: boolean };
};

describe('rechazar un cheque directo sin Bancos', () => {
  it('lo saca de «Valores por depositar», la factura vuelve a deber y a estar pendiente en el libro', async () => {
    const lineas = [{ conceptoDeIngresoId: e.conceptoId, total: '300.00' }];
    const factura = await propietario().post(RUTA_LIBRO, documentoDeVentaDePrueba(e, { lineas }));
    expect(factura.estado, JSON.stringify(factura.cuerpo)).toBe(201);
    const libro = factura.cuerpo.documento.id as string;
    const lista = (await propietario().get(`${RUTA}/clientes/${e.clienteId}/saldos`)).cuerpo;
    const cargoId = (lista.cargos ?? lista.documentos)[0].id as string;
    const cobro = await propietario().post(`${RUTA}/cobros`, {
      clienteId: e.clienteId,
      forma: 'directo',
      medio: 'cheque',
      monto: '300.00',
      referencia: '551',
      bancoDelCheque: 'Banrural',
      aplicaciones: [{ cargoId, monto: '300.00' }],
    });
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
    expect(await reporte()).toMatchObject({ valoresPorDepositar: '300.00' });
    expect((await enElLibro(libro)).procesado).toBe(true);

    const rechazo = await propietario().post(`${RUTA}/cobros/${cobro.cuerpo.id}/rechazar`, { motivo: 'Sin fondos' });

    expect(rechazo.estado, JSON.stringify(rechazo.cuerpo)).toBe(200);
    expect(rechazo.cuerpo).toMatchObject({ estado: 'rechazado', rechazo: { movimientoId: null } });
    expect((await enElLibro(libro)).procesado).toBe(false);
    const despues = await reporte();
    expect(despues).toMatchObject({ valoresPorDepositar: '0.00' });
    expect(despues.cuadre).toMatchObject({ cobrado: '0.00', rechazadoDeRecibosAnteriores: '0.00' });
    expect(despues.cobros).toEqual([expect.objectContaining({ estado: 'rechazado' })]);
  });
});

describe('el cuadre según cuándo se cobró y cuándo se rechazó', () => {
  const reporteDe = async (desde: string, hasta: string) =>
    (await propietario().get(`${RUTA}/reportes/cobrado-sin-caja-ni-banco?desde=${desde}&hasta=${hasta}`)).cuerpo;

  /** Cobra un cheque directo, lo rechaza y pone las dos fechas como el dueño de la base. */
  async function cobrarYRechazar(fecha: string, fechaDeRechazo: string): Promise<string> {
    const cobro = await propietario().post(`${RUTA}/cobros`, {
      clienteId: e.clienteId,
      forma: 'directo',
      medio: 'cheque',
      monto: '100.00',
      referencia: '900',
      bancoDelCheque: 'Banrural',
      anticipo: { naturaleza: 'bien' },
      claseDelSaldoAFavor: 'cobro',
    });
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
    const id = cobro.cuerpo.id as string;
    const rechazo = await propietario().post(`${RUTA}/cobros/${id}/rechazar`, { motivo: 'Sin fondos' });
    expect(rechazo.estado, JSON.stringify(rechazo.cuerpo)).toBe(200);
    await comoPropietario('update cuentas_por_cobrar.cobros set fecha = $2, fecha_de_rechazo = $3 where id = $1', [
      id,
      fecha,
      fechaDeRechazo,
    ]);
    return id;
  }

  it('rechazado después del período, dentro de él siendo anterior, y antes de él', async () => {
    const id = await cobrarYRechazar('2026-01-20', '2026-02-10');
    const rechazadoEnFebrero = expect.objectContaining({
      id,
      rechazo: expect.objectContaining({ fecha: '2026-02-10' }),
    });

    const enero = await reporteDe('2026-01-01', '2026-01-31');
    expect(enero.cobros).toEqual([rechazadoEnFebrero]);
    expect(enero.cuadre).toMatchObject({
      cobrado: '100.00',
      rechazadoDeRecibosAnteriores: '0.00',
      valoresPorDepositar: '100.00',
    });

    const febrero = await reporteDe('2026-02-01', '2026-02-28');
    expect(febrero.cobros).toEqual([]);
    expect(febrero.rechazadosDePeriodosAnteriores).toEqual([rechazadoEnFebrero]);
    expect(febrero.cuadre).toMatchObject({
      saldoAnterior: '100.00',
      cobrado: '0.00',
      rechazadoDeRecibosAnteriores: '100.00',
      depositado: '0.00',
      valoresPorDepositar: '0.00',
    });

    const marzo = await reporteDe('2026-03-01', '2026-03-31');
    expect(marzo).toMatchObject({ cobros: [], rechazadosDePeriodosAnteriores: [], valoresPorDepositar: '0.00' });
    expect(marzo.cuadre).toMatchObject({ saldoAnterior: '0.00', rechazadoDeRecibosAnteriores: '0.00' });
  });
});
