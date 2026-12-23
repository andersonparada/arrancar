import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  AvisoParaLaDeclaracion,
  CifrasParaLaDeclaracion,
} from '../../../../core/contratos/libro-de-compras.contratos.js';
import { cifrasDeLaDeclaracion } from '../../../dominio/libro/cifras-de-la-declaracion.js';
import { libroDelPeriodo } from '../../../dominio/libro/libro-del-periodo.js';
import { ultimoDiaDelMes } from '../../../dominio/fechas-del-libro.js';
import { avisoDeConstanciasPorPedir } from '../../../dominio/retenciones/constancias-por-pedir.js';
import type { DatosDeLaEmpresaParaVentas } from '../../puertos/puertos-de-documentos.js';
import type { ConsultasDelLibro } from '../../puertos/puertos-del-libro.js';
import type { LectorDelMesDeAplicacion } from '../../puertos/puertos-de-retenciones.js';

interface Dependencias {
  consultas: ConsultasDelLibro;
  datosDeLaEmpresa: DatosDeLaEmpresaParaVentas;
  mesDeAplicacion: LectorDelMesDeAplicacion;
}

/**
 * Responde a Libro de compras la pregunta `cifras_para_la_declaracion`. Corre dentro de la transacción de quien
 * pregunta, así que no abre otra. Un mes sin ventas responde las cifras en `0.00` (un débito conocido igual a cero);
 * solo un mes anterior a la fecha de inicio de la empresa responde `null`: ahí no se puede saber.
 */
export class ResponderCifrasDeLaDeclaracion {
  constructor(private readonly dependencias: Dependencias) {}

  async ejecutar(operador: Operador, periodo: string): Promise<CifrasParaLaDeclaracion | null> {
    const { consultas, datosDeLaEmpresa } = this.dependencias;
    const inicio = await datosDeLaEmpresa.fechaDeInicio(operador);
    if (inicio !== null && ultimoDiaDelMes(periodo) < inicio) return null;
    const { resumen } = libroDelPeriodo(await consultas.documentosDelPeriodo(periodo), 'general');
    const retencionesDeIva = await consultas.retencionesDeIvaConConstancia(periodo);
    return {
      modulo: 'libro-de-ventas',
      clave: 'ventas',
      cifras: cifrasDeLaDeclaracion({ resumen, retencionesDeIva }),
      avisos: await this.avisos(operador, periodo),
    };
  }

  /** Solo con los clientes privados en el mes de la factura: con la constancia, no hay prisa por pedirla. */
  private async avisos(operador: Operador, periodo: string): Promise<AvisoParaLaDeclaracion[]> {
    const { consultas, mesDeAplicacion } = this.dependencias;
    if ((await mesDeAplicacion.paraEmpresa(operador)).privados !== 'factura') return [];
    const { documentos, montoCentavos } = await consultas.constanciasPorPedir(periodo);
    if (documentos === 0) return [];
    const mensaje = avisoDeConstanciasPorPedir(periodo, { documentos, montoCentavos });
    return [{ codigo: 'constancias_por_pedir', mensaje, cantidad: documentos }];
  }
}
