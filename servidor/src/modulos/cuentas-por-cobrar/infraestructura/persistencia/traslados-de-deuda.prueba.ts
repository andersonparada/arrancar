/**
 * Prueba de integración contra PostgreSQL: trasladar la deuda de dos comprobantes de control a la factura que los
 * regulariza (§6.4) no cambia ni un centavo del saldo del cliente, a ninguna fecha de corte (con cobro, abono, ajuste
 * y un castigo anulado, §24.8-G), ni cambia los recibos ya entregados.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { AuditoriaPostgres } from '../../../core/compartido/infraestructura/auditoria-postgres.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import type { DocumentoDeVentaParaDestino } from '../../../core/contratos/libro-de-ventas.contratos.js';
import { TrasladoDeLaDeuda } from '../../aplicacion/apoyo/documentos/traslado-de-la-deuda.js';
import { reciboDeCobroDto } from '../../aplicacion/dto/cobro.dto.js';
import { MOTIVO_DEL_TRASLADO_DE_AJUSTE } from '../../dominio/traslado-de-deuda.js';
import { ajustesDeSaldo } from './ajustes-de-saldo.tablas.js';
import { aplicacionesDeAbonos, aplicacionesDeCobros } from './aplicaciones.tablas.js';
import { castigos } from './castigos.tablas.js';
import { netoSegunElEstado, netoSegunLaCartera } from './reportes-de-cartera.soporte.js';
import { ConsultasDeCobrosDrizzle } from './consultas-de-cobros.drizzle.js';
import { RepositorioDeDocumentosDrizzle } from './repositorio-de-documentos.drizzle.js';
import { cobroDeCartera, documentoDeCartera, insertarCobro, insertarDocumento } from './cartera.soporte.js';
import {
  armarEscenario,
  comoPropietario,
  contextoDe,
  HOY,
  insertarVenta,
  limpiarEscenario,
  ventaDeControl,
  type Escenario,
} from './escenario.soporte.js';
import { SaldosAlCorteDrizzle } from './saldos-al-corte.drizzle.js';
import { TrasladosDeDeudaDrizzle } from './traslados-de-deuda.drizzle.js';

let e: Escenario;
let comprobantes: string[];
let facturaId: string;
let abonoId: string;
let cobroDeDosId: string;
let cobroDeUnoId: string;

/** Las fechas de corte que se comparan antes y después; `null` es hoy. */
const CORTES = ['2026-01-20', '2026-02-05', '2026-02-11', '2026-02-15', '2026-02-25', '2026-03-01', null];

const sembrar = async (cambios: Parameters<typeof documentoDeCartera>[1]) =>
  (await insertarDocumento(e, documentoDeCartera(e, cambios)))[0]!.id;

async function comprobante(numero: number): Promise<string> {
  const [venta] = await insertarVenta(
    e,
    ventaDeControl(e, { clienteId: e.clienteId, numero, numeroImpreso: `CV-${String(numero).padStart(6, '0')}` }),
  );
  return sembrar({
    origen: 'venta_de_control',
    tipo: 'comprobante_interno',
    ventaId: venta!.id,
    numero: `CV-${String(numero).padStart(6, '0')}`,
    fechaEmision: '2026-01-10',
    saldoAlInicio: null,
  });
}

/** Un cobro de la fecha con sus aplicaciones: el mismo monto a cada comprobante. */
async function cobrar(cargoIds: string[], monto: string, total: string): Promise<string> {
  const [cobro] = await insertarCobro(e, cobroDeCartera(e, { fecha: '2026-02-01', monto: total }));
  const comun = { empresaId: e.empresaId, clienteId: e.clienteId, fecha: '2026-02-01' };
  await enTransaccionSegura(contextoDe(e, e.usuarioA), async (tx) => {
    for (const cargoId of cargoIds) {
      await tx.insert(aplicacionesDeCobros).values({ ...comun, cobroId: cobro!.id, cargoId, monto });
    }
  });
  return cobro!.id;
}

/** Cada comprobante de 100 recibe 30 de un cobro; el segundo, además, 5 de otro; el primero, 10 de una nota de abono. */
async function sembrarPagos(): Promise<void> {
  cobroDeDosId = await cobrar(comprobantes, '30.00', '60.00');
  cobroDeUnoId = await cobrar([comprobantes[1]!], '5.00', '5.00');
  abonoId = await sembrar({
    clase: 'abono',
    tipo: 'nota_de_abono',
    vencimiento: null,
    fechaEmision: '2026-02-01',
    total: '10.00',
    saldoAlInicio: null,
  });
  const comun = { empresaId: e.empresaId, clienteId: e.clienteId, fecha: '2026-02-01' };
  await enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
    tx.insert(aplicacionesDeAbonos).values({ ...comun, abonoId, cargoId: comprobantes[0]!, monto: '10.00' }),
  );
}

/** Un ajuste vigente en el primer comprobante y un castigo del segundo, anulado antes de la factura. */
async function sembrarAjusteYCastigo(): Promise<void> {
  const comun = { empresaId: e.empresaId, clienteId: e.clienteId };
  await enTransaccionSegura(contextoDe(e, e.usuarioA), async (tx) => {
    await tx.insert(ajustesDeSaldo).values({
      ...comun,
      documentoId: comprobantes[0]!,
      monto: '0.75',
      fecha: '2026-02-10',
      causa: 'diferencia_menor',
      motivo: 'Centavos que no se cobran',
      cobroId: cobroDeDosId,
    });
    await tx.insert(castigos).values({
      ...comun,
      numero: 1,
      anioDeNumero: 0,
      cargoId: comprobantes[1]!,
      fecha: '2026-02-10',
      monto: '20.00',
      causa: 'otra',
      motivo: 'Castigo equivocado',
      respaldo: 'Acta 1',
      regimenIsrDeLaEmpresa: 'sin_dato',
      estado: 'anulado',
      anuladoEn: new Date('2026-02-20T18:00:00Z'),
      anuladoPor: e.usuarioA,
      motivoDeAnulacion: 'Sí va a pagar',
    });
  });
}

beforeAll(async () => {
  e = await armarEscenario('trasladosdedeuda');
  comprobantes = [await comprobante(1), await comprobante(2)];
  await sembrarPagos();
  await sembrarAjusteYCastigo();
});

afterAll(async () => {
  await comoPropietario('delete from core.auditoria where cuenta_id = $1', [e.cuentaId]);
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

const reciboDe = (cobroId: string) =>
  enTransaccionSegura(contextoDe(e, e.usuarioA), async () => {
    const lecturas = new ConsultasDeCobrosDrizzle();
    const fila = (await lecturas.buscar(cobroId))!;
    const aplicaciones = await lecturas.aplicacionesDe(cobroId);
    return reciboDeCobroDto(fila, { aplicaciones, retenciones: await lecturas.retencionesDe(cobroId) });
  });

const estadoAl = (corte: string | null) =>
  enTransaccionSegura(contextoDe(e, e.usuarioA), async () => {
    const documentos = await new SaldosAlCorteDrizzle().documentosDelCliente(e.clienteId, corte);
    const saldos = new Map(documentos.map(({ documento, saldoCentavos }) => [documento.id, saldoCentavos]));
    const neto = documentos.reduce(
      (suma, { documento, saldoCentavos }) => suma + (documento.clase === 'cargo' ? saldoCentavos : -saldoCentavos),
      0,
    );
    return { saldos, neto };
  });

const netos = async () => {
  const todos: number[] = [];
  for (const corte of CORTES) todos.push((await estadoAl(corte)).neto);
  return todos;
};

/** El traslado como lo hace `RecibirDocumento`, con sus repositorios de verdad. */
const trasladarALaFactura = () =>
  enTransaccionSegura(contextoDe(e, e.usuarioA), async () => {
    const documentos = new RepositorioDeDocumentosDrizzle();
    const traslado = new TrasladoDeLaDeuda({
      documentos,
      traslados: new TrasladosDeDeudaDrizzle(),
      auditoria: new AuditoriaPostgres(),
    });
    const pedido = {
      clienteId: e.clienteId,
      clase: 'cargo',
      totalCentavos: 20_000,
      sustituyeCargos: comprobantes,
    } as DocumentoDeVentaParaDestino;
    const preparado = (await traslado.preparar(pedido))!;
    const factura = (await documentos.buscarPorId(facturaId, false))!;
    await traslado.trasladar(preparado, factura);
    expect(await new TrasladosDeDeudaDrizzle().sustituyeCargos(facturaId)).toBe(true);
  });

describe('traslado de la deuda a la factura', () => {
  let netosAntes: number[];
  let recibosAntes: unknown[];

  it('no cambia el saldo del cliente a ninguna fecha, ni los recibos entregados', async () => {
    netosAntes = await netos();
    recibosAntes = [await reciboDe(cobroDeDosId), await reciboDe(cobroDeUnoId)];
    facturaId = await sembrar({ fechaEmision: '2026-03-01', total: '200.00', saldoAlInicio: '200.00' });

    await trasladarALaFactura();

    expect(await netos()).toEqual(netosAntes);
    expect([await reciboDe(cobroDeDosId), await reciboDe(cobroDeUnoId)]).toEqual(recibosAntes);
    const { aplicaciones } = await reciboDe(cobroDeDosId);
    expect(aplicaciones.map(({ documento }) => documento).sort()).toEqual(['CV-000001', 'CV-000002']);
  });

  it('los reportes de cartera dan ese mismo saldo a cada corte, sin el ajuste que se trasladó', async () => {
    const cortes = CORTES.map((corte) => corte ?? HOY);
    for (const [indice, corte] of cortes.entries()) {
      expect([corte, await netoSegunLaCartera(e, corte)]).toEqual([corte, netosAntes[indice]]);
      expect([corte, await netoSegunElEstado(e, corte)]).toEqual([corte, netosAntes[indice]]);
    }
  });

  it('la factura debe lo que debían los comprobantes, sin cambiar su total, y el abono no se usa dos veces', async () => {
    const antes = await estadoAl('2026-02-15');
    expect(antes.saldos.get(comprobantes[0]!)).toBe(5_925);
    expect(antes.saldos.has(facturaId)).toBe(false);
    expect(antes.saldos.get(abonoId)).toBe(0);

    const despues = await estadoAl(null);
    expect(despues.saldos.get(facturaId)).toBe(12_425);
    expect(despues.saldos.has(comprobantes[0]!)).toBe(false);
    expect(despues.saldos.get(abonoId)).toBe(0);
    const [factura] = await comoPropietario<{ total: string }>(
      'select total::text from cuentas_por_cobrar.documentos where id = $1',
      [facturaId],
    );
    expect(factura!.total).toBe('200.00');
  });

  it('el ajuste pasa a la factura con sus datos, el anterior queda anulado y queda su auditoría', async () => {
    const filas = await comoPropietario<Record<string, string>>(
      `select id, documento_id, monto::text, fecha::text, motivo, cobro_id, estado, motivo_de_anulacion, trasladado_de_id
       from cuentas_por_cobrar.ajustes_de_saldo where empresa_id = $1 order by estado`,
      [e.empresaId],
    );
    const [anterior, nuevo] = filas;
    expect(anterior).toMatchObject({
      estado: 'anulado',
      motivo_de_anulacion: MOTIVO_DEL_TRASLADO_DE_AJUSTE,
    });
    expect(nuevo).toMatchObject({
      documento_id: facturaId,
      monto: '0.75',
      fecha: '2026-02-10',
      motivo: 'Centavos que no se cobran',
      cobro_id: cobroDeDosId,
      estado: 'vigente',
      trasladado_de_id: anterior!.id,
    });
    const rastro = await comoPropietario(
      `select 1 from core.auditoria where recurso = 'cuentas-por-cobrar.ajustes' and accion = 'corregir'
         and registro_id = $1`,
      [anterior!.id],
    );
    expect(rastro).toHaveLength(1);
  });
});
