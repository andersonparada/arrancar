import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Ciclo } from '../../../dominio/ciclo.js';
import type { CicloDto, SolicitudDeCiclo } from '../../dto/ciclo.dto.js';
import { comprobarReferenciasDelCiclo } from './comprobar-referencias-de-ciclo.js';
import { parcelasConvertidas, pedidoDeAreaDe, type DependenciasDeCiclos } from './dependencias-de-ciclos.js';

export class CrearCiclo {
  constructor(private readonly dependencias: DependenciasDeCiclos) {}

  /**
   * Crea un ciclo planificado con sus parcelas, comprobando el uso y el área de cada una.
   * @throws RecursoNoEncontrado si la localidad, el cultivo, la variedad, el destino, la plantación, el ciclo asociado o
   * una parcela no existen o el operador no los ve.
   * @throws CicloInvalido, ClaseDeCicloNoAdmitida, ParcelaSinUsoDeCultivo o AreaSembradaMayorQueUtil si no cumple las reglas.
   * @throws RecursoDuplicado si repite el código.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeCiclo): Promise<CicloDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const id = await this.crearDentro(operador, solicitud);
      return this.dependencias.consultas.obtener(id);
    });
  }

  /** Lo mismo, dentro de la transacción de quien llama (la plantación abre así su ciclo de formación). */
  async crearDentro(operador: Operador, solicitud: SolicitudDeCiclo): Promise<string> {
    const { referencias, conversor, validador, repositorio } = this.dependencias;
    await comprobarReferenciasDelCiclo(referencias, solicitud);
    const parcelas = await parcelasConvertidas(conversor, operador, {
      parcelas: solicitud.parcelas,
      esAsociado: !!solicitud.asociadoACicloId,
    });
    const { parcelas: _escritas, ...datos } = solicitud;
    const ciclo = Ciclo.crear(Identificador.desde(operador.empresaId), {
      ...datos,
      divididoDeCicloId: null,
      parcelas,
    });
    await validador.validar(operador, pedidoDeAreaDe(ciclo, parcelas));
    await repositorio.agregar(ciclo);
    return ciclo.id.valor;
  }
}
