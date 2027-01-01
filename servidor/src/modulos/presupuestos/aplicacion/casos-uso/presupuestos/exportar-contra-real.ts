import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { libroDeContraReal } from '../../exportacion/hoja-de-contra-real.js';
import type { EscritorDeContraReal, IdentidadDeLaEmpresa } from '../../puertos/exportacion.js';
import type { ConsultarContraReal, SolicitudDeContraReal } from './consultar-contra-real.js';
import type { ObtenerPresupuesto } from './obtener-presupuesto.js';

export interface DependenciasDeExportarContraReal {
  consultar: ConsultarContraReal;
  obtener: ObtenerPresupuesto;
  identidad: IdentidadDeLaEmpresa;
  escritor: EscritorDeContraReal;
  hoy: () => string;
}

export class ExportarContraReal {
  constructor(private readonly dependencias: DependenciasDeExportarContraReal) {}

  /**
   * El mismo reporte de la pantalla, en Excel y con el mismo detalle reservado.
   * @throws RecursoNoEncontrado si el presupuesto no existe o no es de la empresa.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeContraReal): Promise<Buffer> {
    const { consultar, obtener, identidad, escritor, hoy } = this.dependencias;
    const { nombre } = await obtener.ejecutar(operador, solicitud.presupuestoId);
    const reporte = await consultar.ejecutar(operador, solicitud);
    const empresa = await identidad.datos(operador);
    return escritor.escribir(libroDeContraReal({ empresa, presupuesto: nombre, reporte, generado: hoy() }));
  }
}
