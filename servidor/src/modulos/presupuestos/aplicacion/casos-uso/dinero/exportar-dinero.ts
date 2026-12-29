import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { libroDeDinero } from '../../exportacion/hoja-de-dinero.js';
import type { EscritorDeContraReal, IdentidadDeLaEmpresa } from '../../puertos/exportacion.js';
import type { ConsultarDinero } from './consultar-dinero.js';
import type { Consulta } from './leer-datos.js';

export interface DependenciasDeExportarDinero {
  consultar: ConsultarDinero;
  identidad: IdentidadDeLaEmpresa;
  escritor: EscritorDeContraReal;
  hoy: () => string;
}

export class ExportarDinero {
  constructor(private readonly dependencias: DependenciasDeExportarDinero) {}

  /** El mismo «Dinero por mes» de la pantalla, en Excel y con el mismo detalle reservado. */
  async ejecutar(operador: Operador, consulta: Consulta): Promise<Buffer> {
    const { consultar, identidad, escritor, hoy } = this.dependencias;
    const dinero = await consultar.ejecutar(operador, consulta);
    const empresa = await identidad.datos(operador);
    return escritor.escribir(libroDeDinero({ empresa, dinero, generado: hoy() }));
  }
}
