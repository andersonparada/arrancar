import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { LibroDeExcel } from '../../../../core/intercambio/aplicacion/puertos/libro-de-excel.js';
import { MontosSinPermiso } from '../../../dominio/errores-de-puesto.js';
import { RangoDeReporteInvalido } from '../../../dominio/errores-de-reporte.js';
import { armarReporte } from '../../reportes/armar-reporte.js';
import { CATALOGO_DE_REPORTES } from '../../reportes/catalogo-de-reportes.js';
import type { DefinicionDeReporte, FuentesDeReporte } from '../../reportes/definicion-de-reporte.js';
import { hojasDeReporte } from '../../reportes/hojas-de-reporte.js';
import type { ArchivoGenerado } from '../../dto/impresion.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import type { ReporteTabular } from '../../dto/reporte.dto.js';
import type { IdentidadDeLaEmpresa } from '../../puertos/puertos-de-impresion.js';

const MAXIMO_DE_DIAS = 366;
const DIA = 86_400_000;

/** Lo que usan los casos de uso de los reportes de §13. */
export interface DependenciasDeReportes extends FuentesDeReporte {
  unidadDeTrabajo: UnidadDeTrabajo;
  empresa: IdentidadDeLaEmpresa;
  reloj: Reloj;
  excel: Pick<LibroDeExcel, 'escribirVarias'>;
}

export interface SolicitudDeReporte {
  clave: string;
  /** Sin fechas: del primero de enero del año de hoy a hoy. */
  desde?: string;
  hasta?: string;
  vista: VistaDeMontos;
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

/** Lee y arma el reporte con lo que el usuario ve. @throws MontosSinPermiso, RecursoNoEncontrado, RangoDeReporteInvalido */
async function armar(
  dependencias: DependenciasDeReportes,
  operador: Operador,
  solicitud: SolicitudDeReporte,
): Promise<ReporteTabular> {
  const definicion = definicionDe(solicitud.clave);
  if (definicion.conMontos && !solicitud.vista.verMontos) {
    throw new MontosSinPermiso(`Para ver el reporte «${definicion.titulo}» necesita el permiso de ver montos.`);
  }
  const filtro = await periodoDe(dependencias, operador, solicitud);
  return dependencias.unidadDeTrabajo.ejecutar(operador, async () =>
    armarReporte({
      definicion,
      lectura: await definicion.leer(dependencias, operador, filtro),
      empresa: await dependencias.empresa.datos(operador),
      filtro,
      verMontos: solicitud.vista.verMontos,
    }),
  );
}

export class ConsultarReporte {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  /** Un reporte de §13 con las filas y la suma de las columnas de dinero. */
  ejecutar(operador: Operador, solicitud: SolicitudDeReporte): Promise<ReporteTabular> {
    return armar(this.dependencias, operador, solicitud);
  }
}

export class ExportarReporte {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  /** El mismo reporte en un Excel de dos hojas: el cuerpo con sus totales y los datos de la empresa y del período. */
  async ejecutar(operador: Operador, solicitud: SolicitudDeReporte): Promise<ArchivoGenerado> {
    const reporte = await armar(this.dependencias, operador, solicitud);
    return {
      nombre: `${reporte.clave}-${reporte.desde}-a-${reporte.hasta}.xlsx`,
      contenido: await this.dependencias.excel.escribirVarias(hojasDeReporte(reporte)),
    };
  }
}
