import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { LibroDeExcel } from '../../../../core/intercambio/aplicacion/puertos/libro-de-excel.js';
import { RangoDeReporteInvalido } from '../../../dominio/errores-de-reportes.js';
import type { ReporteDeProduccion } from '../../../dominio/reportes/reporte.js';
import { SinPermisoDeCostos } from '../../errores.js';
import type { PeriodoDeReporte } from '../../puertos/consultas-de-reportes.js';
import {
  CATALOGO_DE_REPORTES,
  type DefinicionDeReporte,
  type FuentesDeReporte,
  type VistaDeReporte,
} from './catalogo-de-reportes.js';
import { hojasDeReporte } from './hojas-de-reporte.js';

const MAXIMO_DE_DIAS = 366;
const DIA = 86_400_000;

export interface DependenciasDeReportes extends FuentesDeReporte {
  unidadDeTrabajo: UnidadDeTrabajo;
  reloj: Reloj;
  auditoria: Auditoria;
  excel: Pick<LibroDeExcel, 'escribirVarias'>;
}

export interface SolicitudDeReporte {
  clave: string;
  /** Sin fechas: del primero de enero del año de hoy a hoy. */
  desde?: string;
  hasta?: string;
  recetaId?: string;
  vista: VistaDeReporte;
}

/** Un reporte de un módulo apagado no existe. @throws RecursoNoEncontrado */
function definicionDe({ clave, vista }: SolicitudDeReporte): DefinicionDeReporte {
  const definicion = CATALOGO_DE_REPORTES.find((reporte) => reporte.clave === clave);
  if (!definicion || (definicion.requiere && !vista.modulos.has(definicion.requiere))) {
    throw new RecursoNoEncontrado('El reporte');
  }
  return definicion;
}

/** El período pedido, o el año en curso hasta hoy. @throws RangoDeReporteInvalido */
async function periodoDe(reloj: Reloj, operador: Operador, pedido: SolicitudDeReporte): Promise<PeriodoDeReporte> {
  const hasta = pedido.hasta ?? (await reloj.hoy(operador));
  const desde = pedido.desde ?? `${hasta.slice(0, 4)}-01-01`;
  const dias = (Date.parse(hasta) - Date.parse(desde)) / DIA;
  if (dias < 0 || dias > MAXIMO_DE_DIAS) throw new RangoDeReporteInvalido(MAXIMO_DE_DIAS);
  return { desde, hasta };
}

const PARCIAL = 'PARCIAL: solo incluye lo de las bodegas que usted ve.';
const PARCIAL_DE_CAJAS = 'PARCIAL: las ventas solo incluyen las cajas que usted ve.';

function notasDeAlcance(definicion: DefinicionDeReporte, vista: VistaDeReporte): string[] {
  const deVentas = definicion.clave === 'costo-y-margen' && vista.ventas === 'permitido' && !vista.veTodasLasCajas;
  const deBodegas = vista.veTodasLasBodegas || definicion.deTodaLaEmpresa ? [] : [PARCIAL];
  const propia = deBodegas.length && definicion.notaDeAlcanceParcial ? [definicion.notaDeAlcanceParcial] : [];
  return [...deBodegas, ...propia, ...(deVentas ? [PARCIAL_DE_CAJAS] : [])];
}

/** Lee y arma el reporte con lo que el usuario ve. @throws SinPermisoDeCostos */
async function armar(
  dependencias: DependenciasDeReportes,
  operador: Operador,
  solicitud: SolicitudDeReporte,
): Promise<ReporteDeProduccion> {
  const definicion = definicionDe(solicitud);
  const { vista, clave, recetaId } = solicitud;
  if (definicion.conMontos && !vista.verCostos) throw new SinPermisoDeCostos();
  const periodo = await periodoDe(dependencias.reloj, operador, solicitud);
  const cuerpo = await definicion.leer(dependencias, { operador, periodo, vista, recetaId });
  const empresa = await dependencias.ajenos.empresa(operador);
  const notas = [...notasDeAlcance(definicion, vista), ...cuerpo.notas];
  return { ...cuerpo, ...periodo, clave, titulo: definicion.titulo, empresa, notas };
}

export class ConsultarReporte {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  ejecutar(operador: Operador, solicitud: SolicitudDeReporte): Promise<ReporteDeProduccion> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => armar(this.dependencias, operador, solicitud));
  }
}

export class ExportarReporte {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  /** El mismo reporte en Excel; queda en la auditoría, en la transacción que lee. */
  async ejecutar(operador: Operador, solicitud: SolicitudDeReporte): Promise<{ nombre: string; contenido: Buffer }> {
    const { unidadDeTrabajo, auditoria, excel } = this.dependencias;
    const reporte = await unidadDeTrabajo.ejecutar(operador, async () => {
      const armado = await armar(this.dependencias, operador, solicitud);
      await auditoria.registrar({
        recurso: 'produccion.reportes',
        registroId: crypto.randomUUID(),
        accion: 'exportar',
        anterior: { reporte: armado.clave, desde: armado.desde, hasta: armado.hasta, filas: armado.filas.length },
      });
      return armado;
    });
    return {
      nombre: `${reporte.clave}-${reporte.desde}-a-${reporte.hasta}.xlsx`,
      contenido: await excel.escribirVarias(hojasDeReporte(reporte)),
    };
  }
}
