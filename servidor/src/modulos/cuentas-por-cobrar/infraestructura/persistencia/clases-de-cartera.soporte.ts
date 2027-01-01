/** Siembra cartera de las dos clases (comprobantes y recibos de pago) para las pruebas de los reportes. */
import { AuditoriaPostgres } from '../../../core/compartido/infraestructura/auditoria-postgres.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import type { DocumentoDeVentaParaDestino } from '../../../core/contratos/libro-de-ventas.contratos.js';
import { TrasladoDeLaDeuda } from '../../aplicacion/apoyo/documentos/traslado-de-la-deuda.js';
import { aplicacionesDeCobros } from './aplicaciones.tablas.js';
import { cobroDeCartera, documentoDeCartera, insertarCobro, insertarDocumento } from './cartera.soporte.js';
import { crucesDeSaldo } from './cruces-de-saldo.tablas.js';
import { comoPropietario, contextoDe, insertarVenta, ventaDeControl, type Escenario } from './escenario.soporte.js';
import { RepositorioDeDocumentosDrizzle } from './repositorio-de-documentos.drizzle.js';
import { TrasladosDeDeudaDrizzle } from './traslados-de-deuda.drizzle.js';

let consecutivo = 0;
const siguiente = () => ++consecutivo;

export async function crearClienteDeCartera(e: Escenario, nombre: string): Promise<string> {
  const [fila] = await comoPropietario<{ id: string }>(
    `with t as (insert into terceros.terceros (cuenta_id, tipo, razon_social, nombre_mostrar)
       values ($1, 'juridica', $2, $2) returning id)
     insert into terceros.clientes (cuenta_id, tercero_id, clase) select $1, id, 'directo' from t returning id`,
    [e.cuentaId, nombre],
  );
  return fila!.id;
}

interface Cargo {
  clienteId: string;
  total: string;
  fecha: string;
  vencimiento?: string;
}

export async function factura(e: Escenario, { clienteId, total, fecha, vencimiento }: Cargo): Promise<string> {
  const datos = {
    clienteId,
    total,
    saldoAlInicio: total,
    fechaEmision: fecha,
    vencimiento: vencimiento ?? '2026-12-20',
  };
  return (await insertarDocumento(e, documentoDeCartera(e, datos)))[0]!.id;
}

/** Una factura de la cartera nacida de su documento del Libro de ventas: la que es de clase formal. */
export async function facturaDelLibro(
  e: Escenario,
  { clienteId, total, fecha, ingresadoEl }: Cargo & { ingresadoEl?: string | undefined },
): Promise<string> {
  const numero = `SA-${siguiente()}`;
  const [documento] = await comoPropietario<{ id: string }>(
    `insert into libro_de_ventas.documentos
       (empresa_id, cuenta_id, tipo, cliente_id, tipo_de_identificacion, nit_receptor, nombre_receptor, numero,
        fecha_emision, periodo, regimen_iva_de_la_empresa, total_en_moneda, total, gravado_bienes, gravado_servicios,
        exento, exportacion, iva, destino)
     select e.id, e.cuenta_id, 'factura', $2, 'nit', '576937K', 'Cliente', $3, $4::date, date_trunc('month', $4::date),
       'general', $5::numeric, $5::numeric, $5::numeric, 0, 0, 0, 0, 'cuentas-por-cobrar'
       from core.empresas e where e.id = $1 returning id`,
    [e.empresaId, clienteId, numero, fecha, total],
  );
  const datos = { origen: 'libro_de_ventas' as const, documentoId: documento!.id, clienteId, numero, total };
  const cargo = { ...datos, saldoAlInicio: null, fechaEmision: fecha, vencimiento: '2026-12-20', ingresadoEl };
  return (await insertarDocumento(e, documentoDeCartera(e, cargo)))[0]!.id;
}

export async function comprobante(e: Escenario, { clienteId, total, fecha, vencimiento }: Cargo): Promise<string> {
  const numero = siguiente();
  const impreso = `CV-${String(numero).padStart(6, '0')}`;
  const [venta] = await insertarVenta(e, ventaDeControl(e, { clienteId, numero, numeroImpreso: impreso }));
  const datos = {
    ...{ origen: 'venta_de_control' as const, tipo: 'comprobante_interno' as const, ventaId: venta!.id },
    ...{ clienteId, numero: impreso, total, saldoAlInicio: null, fechaEmision: fecha },
    vencimiento: vencimiento ?? '2026-12-20',
  };
  return (await insertarDocumento(e, documentoDeCartera(e, datos)))[0]!.id;
}

interface Recibo {
  clienteId: string;
  monto: string;
  fecha: string;
  clase?: 'cobro' | 'pago_de_control';
  cambios?: Parameters<typeof cobroDeCartera>[1];
}

/** Un recibo directo en efectivo, con la numeración de su clase (no es un saldo inicial: cuenta como cobrado). */
export async function valoresDeRecibo(e: Escenario, { clienteId, monto, fecha, clase, cambios }: Recibo) {
  const claseDeRecibo = clase ?? 'cobro';
  const documento = claseDeRecibo === 'cobro' ? 'recibo_de_cobro' : 'recibo_de_pago';
  const [numeracion] = await comoPropietario<{ id: string }>(
    'select id from cuentas_por_cobrar.numeraciones_de_control where empresa_id = $1 and documento = $2',
    [e.empresaId, documento],
  );
  const numero = siguiente();
  const datos = {
    ...{ clienteId, monto, fecha, claseDeRecibo, numero, numeracionId: numeracion!.id },
    ...{
      forma: 'directo' as const,
      medio: 'efectivo' as const,
      numeroImpreso: `RX-${String(numero).padStart(6, '0')}`,
    },
    ...cambios,
  };
  return cobroDeCartera(e, datos);
}

export async function recibo(e: Escenario, datos: Recibo): Promise<string> {
  return (await insertarCobro(e, await valoresDeRecibo(e, datos)))[0]!.id;
}

interface Aplicacion {
  clienteId: string;
  cobroId: string;
  cargoId: string;
  monto: string;
  fecha: string;
  cambios?: Partial<typeof aplicacionesDeCobros.$inferInsert>;
}

export const aplicar = (e: Escenario, { cambios, ...datos }: Aplicacion) =>
  enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
    tx
      .insert(aplicacionesDeCobros)
      .values({ empresaId: e.empresaId, ...datos, ...cambios })
      .returning(),
  );

/** Una aplicación entre clases con su documento de cruce. */
export async function cruzar(e: Escenario, datos: Omit<Aplicacion, 'cambios'>) {
  const [cruce] = await enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
    tx
      .insert(crucesDeSaldo)
      .values({ empresaId: e.empresaId, ...datos, numero: siguiente(), anioDeNumero: 2026, motivo: 'Pidió cruzar' })
      .returning(),
  );
  return aplicar(e, { ...datos, cambios: { cruceId: cruce!.id } });
}

interface Regularizacion {
  clienteId: string;
  comprobantes: string[];
  facturaId: string;
  totalCentavos: number;
}

/** El traslado como lo hace `RecibirDocumento`, con sus repositorios de verdad. */
export const trasladar = (e: Escenario, { clienteId, comprobantes, facturaId, totalCentavos }: Regularizacion) =>
  enTransaccionSegura(contextoDe(e, e.usuarioA), async () => {
    const documentos = new RepositorioDeDocumentosDrizzle();
    const traslado = new TrasladoDeLaDeuda({
      documentos,
      traslados: new TrasladosDeDeudaDrizzle(),
      auditoria: new AuditoriaPostgres(),
    });
    const pedido = { clienteId, clase: 'cargo', totalCentavos, sustituyeCargos: comprobantes };
    const preparado = (await traslado.preparar(pedido as DocumentoDeVentaParaDestino))!;
    await traslado.trasladar(preparado, (await documentos.buscarPorId(facturaId, false))!);
  });
