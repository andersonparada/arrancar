import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { anioDe } from '../../../../core/calendario/dominio/fecha-iso.js';
import { avisosDeLaFechaDeInicio } from '../../../dominio/fecha-de-inicio.js';
import { avisoDelLimiteAnual, limiteDelAnio } from '../../../dominio/libro/limite-del-pequeno-contribuyente.js';
import { dtoDelLibro, type LibroDto } from '../../dto/libro.dto.js';
import type { DatosDeLaEmpresaParaVentas } from '../../puertos/puertos-de-documentos.js';
import type { LectorDeLimitesAnuales, LibroArmado } from '../../puertos/puertos-del-libro.js';
import { armarLibro, periodoDelLibro, type DependenciasParaArmarElLibro } from './armar-libro.js';

interface Dependencias extends DependenciasParaArmarElLibro {
  unidadDeTrabajo: UnidadDeTrabajo;
  limites: LectorDeLimitesAnuales;
  datosDeLaEmpresa: DatosDeLaEmpresaParaVentas;
}

/** El libro de ventas de un período, con la columna que toca según el régimen, el anexo de abonos y los avisos. */
export class ConsultarLibro {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, periodo: string): Promise<LibroDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const armado = await armarLibro(this.dependencias, operador, periodoDelLibro(periodo));
      return dtoDelLibro(armado, await this.avisos(operador, armado));
    });
  }

  /** El mes incompleto por la fecha de inicio y, en el pequeño contribuyente, el 80 % y el 100 % del límite anual. */
  private async avisos(operador: Operador, armado: LibroArmado): Promise<string[]> {
    const inicio = await this.dependencias.datosDeLaEmpresa.fechaDeInicio(operador);
    const avisos = avisosDeLaFechaDeInicio(armado.periodo, inicio);
    if (armado.regimenIva !== 'pequeno_contribuyente') return avisos;
    const limites = await this.dependencias.limites.porAnio(operador);
    const ventas = await this.dependencias.consultas.ventasDelAnioHasta(armado.periodo);
    const aviso = avisoDelLimiteAnual(ventas, limiteDelAnio(limites, anioDe(armado.periodo)));
    return aviso ? [...avisos, aviso] : avisos;
  }
}
