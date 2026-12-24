import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { LibroDeExcel } from '../../../../core/intercambio/aplicacion/puertos/libro-de-excel.js';
import { RangoDeReporteInvalido } from '../../../dominio/errores-de-reportes.js';
import { SinPermisoDeCostos } from '../../errores-de-costos.js';
import type { ArchivoDeReporte, ReporteTabular, VistaDeReporte } from '../../dto/reporte.dto.js';
import type { IdentidadDeLaEmpresa } from '../../puertos/reportes.js';
import { armarReporte } from '../../reportes/armar-reporte.js';
import { CATALOGO_DE_REPORTES } from '../../reportes/catalogo-de-reportes.js';
import type { DefinicionDeReporte, FuentesDeReporte } from '../../reportes/definicion-de-reporte.js';
import { hojasDeReporte } from '../../reportes/hojas-de-reporte.js';
import { notasDeAlcance } from '../../reportes/notas-de-alcance.js';

const MAXIMO_DE_DIAS = 366;
const DIA = 86_400_000;

/** Lo que usan los casos de uso de los reportes de §13. */
export interface DependenciasDeReportes extends FuentesDeReporte {
  unidadDeTrabajo: UnidadDeTrabajo;
  empresa: IdentidadDeLaEmpresa;
  reloj: Reloj;
  auditoria: Auditoria;
  excel: Pick<LibroDeExcel, 'escribirVarias'>;
}

export interface SolicitudDeReporte {
  clave: string;
  /** Sin fechas: del primero de enero del año de hoy a hoy. */
  desde?: string;
  hasta?: string;
  cicloId?: string;
  vista: VistaDeReporte;
}

function definicionDe(clave: string): DefinicionDeReporte {
  const definicion = CATALOGO_DE_REPORTES.find((reporte) => reporte.clave === clave);
  if (!definicion) throw new RecursoNoEncontrado('El reporte');
  return definicion;
}

/** El período pedido, o el año en curso hasta hoy. @throws RangoDeReporteInvalido */
async function periodoDe(dependencias: DependenciasDeReportes, operador: Operador, pedido: SolicitudDeReporte) {
  const hoy = await dependencias.reloj.hoy(operador);
  const hasta = pedido.hasta ?? hoy;
  const desde = pedido.desde ?? `${hasta.slice(0, 4)}-01-01`;
  const dias = (Date.parse(hasta) - Date.parse(desde)) / DIA;
  if (dias < 0 || dias > MAXIMO_DE_DIAS) throw new RangoDeReporteInvalido(MAXIMO_DE_DIAS);
  return { desde, hasta };
}

interface PedidoDeArmado {
  operador: Operador;
  solicitud: SolicitudDeReporte;
  /** Es una exportación: queda en la auditoría, en la misma transacción que lee. */
  exportando?: boolean;
}

/** El ciclo pedido, si el reporte admite filtrar por él. @throws RecursoNoEncontrado si el operador no lo ve. */
async function cicloDe(dependencias: DependenciasDeReportes, definicion: DefinicionDeReporte, cicloId?: string) {
  if (cicloId === undefined || definicion.admiteCiclo !== true) return undefined;
  const ciclo = await dependencias.consultas.cicloDelReporte(cicloId);
  if (ciclo === null) throw new RecursoNoEncontrado('El ciclo');
  return ciclo;
}

/** Lee y arma el reporte con lo que el usuario ve. @throws SinPermisoDeCostos, RecursoNoEncontrado, RangoDeReporteInvalido */
async function armar(dependencias: DependenciasDeReportes, pedido: PedidoDeArmado): Promise<ReporteTabular> {
  const { operador, solicitud, exportando = false } = pedido;
  const { vista } = solicitud;
  const definicion = definicionDe(solicitud.clave);
  if (definicion.conMontos && !vista.verCostos) throw new SinPermisoDeCostos();
  const periodo = await periodoDe(dependencias, operador, solicitud);
  return dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
    const ciclo = await cicloDe(dependencias, definicion, solicitud.cicloId);
    const filtro = { ...periodo, ...(ciclo && { cicloId: ciclo.id }) };
    const armado = armarReporte({
      definicion,
      lectura: await definicion.leer(dependencias, { operador, filtro, vista }),
      empresa: await dependencias.empresa.datos(operador),
      filtro: periodo,
      verCostos: vista.verCostos,
      notas: notasDeAlcance(definicion, vista),
    });
    const reporte = { ...armado, ...(ciclo && { ciclo }) };
    if (exportando) await auditarExportacion(dependencias, reporte);
    return reporte;
  });
}

/** Cada exportación queda en la auditoría: un reporte se lleva datos de la finca y de sus trabajadores. */
async function auditarExportacion(dependencias: DependenciasDeReportes, reporte: ReporteTabular): Promise<void> {
  await dependencias.auditoria.registrar({
    recurso: 'cultivos.reportes',
    registroId: crypto.randomUUID(),
    accion: 'exportar',
    anterior: {
      reporte: reporte.clave,
      desde: reporte.desde,
      hasta: reporte.hasta,
      filas: reporte.filas.length,
      ...(reporte.ciclo && { ciclo: reporte.ciclo.nombre }),
    },
  });
}

export class ConsultarReporte {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  /** Un reporte de §13 con las filas y la suma de las columnas de dinero. */
  ejecutar(operador: Operador, solicitud: SolicitudDeReporte): Promise<ReporteTabular> {
    return armar(this.dependencias, { operador, solicitud });
  }
}

export class ExportarReporte {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  /** El mismo reporte en un Excel: el cuerpo con sus totales, una hoja por sección y los datos de la empresa. */
  async ejecutar(operador: Operador, solicitud: SolicitudDeReporte): Promise<ArchivoDeReporte> {
    const reporte = await armar(this.dependencias, { operador, solicitud, exportando: true });
    return {
      nombre: `${reporte.clave}-${reporte.desde}-a-${reporte.hasta}.xlsx`,
      contenido: await this.dependencias.excel.escribirVarias(hojasDeReporte(reporte)),
    };
  }
}
