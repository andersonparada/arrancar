/**
 * El escenario de CT-ORI-e: un activo comprado con factura (Q12,000.00 de costo, 12 meses, fiscal 20 %) que recibe notas
 * de crédito del libro de compras, con Contabilidad desde el inicio. El reloj del servidor se mueve por 2026.
 */
import { expect, vi } from 'vitest';
import {
  enlazarOtrosIngresos,
  crearCuentaDeDetalle,
  fijarElInicioDeLaEmpresa,
  enlazarLoDelLibro,
} from './contabilidad-de-modulos.js';
import { comoPropietario } from './consultas-de-propietario.js';
import type { EntornoApi } from './entorno-api.js';
import { claseDe } from './escenario-de-activos.js';
import { crearCuentasYEnlaces, exigir, iniciarContabilidad } from './escenario-de-apertura-de-activos.js';
import type { EmpresaDeApertura } from './escenario-de-apertura-de-activos.js';
import { asignacionNueva, capitalizar, lineaDeActivo, prepararBandeja } from './escenario-de-bandeja-de-activos.js';
import { registrarDocumento, type EscenarioDeBandeja } from './escenario-de-bandeja-de-activos.js';
import { ACTIVOS } from './escenario-de-divisiones.js';

export const MEJORAS = '/api/activos-fijos/mejoras';

export interface EmpresaConNotas extends EmpresaDeApertura {
  bandeja: EscenarioDeBandeja;
}

/** Corre la acción con el reloj del servidor a mediodía de Guatemala de ese día. */
export async function enElDia<T>(fecha: string, accion: () => Promise<T>): Promise<T> {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${fecha}T18:00:00Z`) });
  try {
    return await accion();
  } finally {
    vi.useRealTimers();
  }
}

export async function enlazar(empresa: EmpresaDeApertura, rol: string, cuentaId: string): Promise<void> {
  exigir(await empresa.cuenta.propietario.put(`/api/contabilidad/enlaces/${rol}`, { llave: null, cuentaId }));
}

/** Los roles que solo pide CT-ORI-e; `otros_ingresos` puede quedar para después. */
async function enlazarLoDeLasNotas(empresa: EmpresaDeApertura, conOtrosIngresos: boolean): Promise<void> {
  const { propietario } = empresa.cuenta;
  const resultado = (codigo: string, nombre: string) =>
    crearCuentaDeDetalle(propietario, { codigo, nombre, resultados: true });
  const ajustes = { codigo: '7', nombre: 'Ajustes de otros años', rubro: 'resultados_acumulados' as const };
  await enlazar(empresa, 'ajustes_de_ejercicios_anteriores', await crearCuentaDeDetalle(propietario, ajustes));
  // Los de la venta de un activo.
  await enlazar(empresa, 'resultado_en_venta_de_activos', await resultado('2.4', 'Resultado en venta'));
  const balance = (codigo: string, nombre: string) => crearCuentaDeDetalle(propietario, { codigo, nombre });
  await enlazar(empresa, 'cuentas_por_cobrar_otras', await balance('1.6', 'Otras cuentas por cobrar'));
  await enlazar(empresa, 'iva_debito_fiscal', await balance('1.7', 'IVA débito fiscal'));
  if (conOtrosIngresos) await enlazarOtrosIngresos(propietario);
  await enlazarLoDelLibro(propietario);
}

interface AltaConNotas {
  usuario: string;
  desde?: string;
  mesSiguiente?: boolean;
  sinOtrosIngresos?: boolean;
  /** La contabilidad se inicia más adelante, con `iniciarDespues`. */
  contabilidadDespues?: boolean;
}

export async function empresaConNotas(entorno: EntornoApi, alta: AltaConNotas): Promise<EmpresaConNotas> {
  const { usuario, desde = '2026-01-01', mesSiguiente, sinOtrosIngresos } = alta;
  const bandeja = await prepararBandeja(entorno, usuario, ['contabilidad']);
  const { cuenta } = bandeja;
  if (mesSiguiente) {
    exigir(await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId }));
    const regla = { nivel: 'empresa', valor: 'mes_siguiente', motivo: 'La empresa deprecia desde el mes siguiente' };
    exigir(await entorno.soporte.put('/api/configuracion/activos-fijos.depreciacion.primer_mes', regla), 204);
  }
  await fijarElInicioDeLaEmpresa(cuenta, desde);
  const claseId = await claseDe(cuenta, 'Instalaciones y mobiliario');
  const empresa = { bandeja, cuenta, claseId, cuentas: { activo: '', obra: '', acumulada: '', puente: '' } };
  if (alta.contabilidadDespues) return empresa;
  const inicio = { fecha: desde, caso: 'desde_la_carga', mascara: '9.9.99.99' };
  exigir(await cuenta.propietario.put('/api/contabilidad/inicio', inicio));
  empresa.cuentas = await crearCuentasYEnlaces(empresa);
  await enlazarLoDeLasNotas(empresa, !sinOtrosIngresos);
  return empresa;
}

/** Inicia la contabilidad en una empresa que ya tiene movimientos: después se arma la apertura. */
export async function iniciarDespues(empresa: EmpresaConNotas, fecha: string): Promise<void> {
  await iniciarContabilidad(empresa, fecha);
  await enlazarLoDeLasNotas(empresa, true);
  const porRegularizar = { codigo: '1.8', nombre: 'Apertura por regularizar' };
  const cuentaId = await crearCuentaDeDetalle(empresa.cuenta.propietario, porRegularizar);
  await enlazar(empresa, 'apertura_por_regularizar', cuentaId);
}

export interface ActivoConFactura {
  activoId: string;
  facturaId: string;
}

const total = (costo: string): string => (Number(costo) * 1.12).toFixed(2);

/** La factura capitalizada en un activo nuevo y puesto en uso ese mismo día. */
export async function activoFacturado(
  { bandeja, claseId }: EmpresaConNotas,
  fecha: string,
  { costo = '12000.00', cantidad = 1, meses = 12 } = {},
): Promise<ActivoConFactura> {
  return enElDia(fecha, async () => {
    const fechas = { fechaEmision: fecha, fechaRecepcion: fecha };
    const lineas = [lineaDeActivo(bandeja, total(costo))];
    const factura = await registrarDocumento(bandeja, { ...fechas, lineas });
    const lineaId = factura.lineaIds[0]!;
    const asignacion = asignacionNueva(bandeja, { lineaId, monto: costo, claseId });
    const creado = await capitalizar(bandeja, [asignacion]);
    exigir(creado, 201);
    const activoId = creado.cuerpo.activos[0].id as string;
    await comoPropietario('update activos_fijos.costos set creado_en = $2 where activo_id = $1', [
      activoId,
      `${fecha}T18:00:00Z`,
    ]);
    await comoPropietario('update activos_fijos.activos set cantidad = $2 where id = $1', [activoId, cantidad]);
    const uso = { fechaDeInicioDeUso: fecha, porcentajeFiscal: '20.00', vidaUtilContableMeses: meses };
    const ruta = `${ACTIVOS}/${activoId}/poner-en-uso`;
    exigir(await bandeja.cuenta.propietario.post(ruta, { ...uso, valorResidual: '0.00' }));
    return { activoId, facturaId: factura.documentoId };
  });
}

interface NotaPedida {
  costo: string;
  fecha: string;
  fechaDelDocumento?: string;
}

/** Aplica al activo, como costo posterior, una línea de nota de crédito que ya está en el libro. */
export const aplicarLinea = (
  { bandeja }: EmpresaConNotas,
  activoId: string,
  { lineaId, costo, fecha }: NotaPedida & { lineaId: string },
) =>
  enElDia(fecha, () =>
    bandeja.cuenta.propietario.post(MEJORAS, {
      activoId,
      clase: 'costo_posterior',
      fecha,
      descripcion: 'Rebaja del proveedor',
      lineas: [{ lineaId, monto: `-${costo}` }],
      costosManuales: [],
    }),
  );

/** Registra la nota de crédito de la factura en el libro; devuelve su línea. */
export async function registrarNota(
  { bandeja }: EmpresaConNotas,
  { facturaId }: ActivoConFactura,
  { costo, fecha, fechaDelDocumento = fecha }: NotaPedida,
): Promise<string> {
  return enElDia(fecha, async () => {
    const nota = await registrarDocumento(bandeja, {
      tipo: 'nota_de_credito',
      serie: 'N',
      documentoAfectadoId: facturaId,
      fechaEmision: fechaDelDocumento,
      fechaRecepcion: fechaDelDocumento,
      lineas: [lineaDeActivo(bandeja, total(costo), { esActivoFijo: false })],
    });
    return nota.lineaIds[0]!;
  });
}

/** Registra la nota de crédito de la factura en el libro y la aplica al activo. */
export async function aplicarNota(empresa: EmpresaConNotas, activo: ActivoConFactura, pedida: NotaPedida) {
  const lineaId = await registrarNota(empresa, activo, pedida);
  return aplicarLinea(empresa, activo.activoId, { ...pedida, lineaId });
}

/** Lo mismo, exigiendo que se guarde; devuelve la mejora. */
export async function notaGuardada(empresa: EmpresaConNotas, activo: ActivoConFactura, pedida: NotaPedida) {
  const respuesta = await aplicarNota(empresa, activo, pedida);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo as { id: string; excesoContable: string };
}

export const anular = ({ cuenta }: EmpresaDeApertura, mejoraId: string, fecha: string) =>
  enElDia(fecha, () => cuenta.propietario.post(`${MEJORAS}/${mejoraId}/anular`, { motivo: 'Se aplicó por error' }));

/** La partida contabilizada de una mejora o de su anulación: cuánto carga (positivo) o abona a cada cuenta, por nombre. */
export async function partidasDeLaMejora({ cuenta }: EmpresaDeApertura, mejoraId: string) {
  const filas = await comoPropietario<{ fecha: string; cuenta: string; monto: number }>(
    `select p.fecha::text as fecha, c.nombre as cuenta, round((l.debe - l.haber) * 100)::int as monto
       from contabilidad.lineas_de_partida l
       join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
       join contabilidad.cuentas c on c.id = l.cuenta_id
      where p.empresa_id = $1 and p.origen_modulo = 'activos-fijos.mejoras' and p.origen_documento_id = $2
        and p.estado = 'contabilizada'
      order by p.fecha, monto`,
    [cuenta.empresaId, mejoraId],
  );
  return filas;
}

/** El costo, la acumulada contable y el valor en libros del activo en el registro al corte del mes. */
export async function cifrasAl({ cuenta }: EmpresaDeApertura, activoId: string, mes: string) {
  const respuesta = await cuenta.propietario.get(`/api/activos-fijos/reportes/registro-de-activos?corte=${mes}`);
  exigir(respuesta);
  const filas = respuesta.cuerpo.filas as Array<Record<string, string>>;
  const fila = filas.find((candidata) => candidata.activoId === activoId)!;
  const { costo, depreciacionAcumuladaContable: acumulada, valorEnLibros } = fila;
  return { costo, acumulada, valorEnLibros };
}
