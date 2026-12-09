import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { FormatoGuardado } from '../../../dominio/formato-guardado.js';
import { exigirQueCabeEnElPapel } from '../../../dominio/formatos-de-cheque/limites-del-papel.js';
import type { FormatoDeChequeDto, SolicitudDeFormatoDeCheque } from '../../dto/formato-de-cheque.dto.js';
import { ultimaVersionActiva } from '../../formatos-de-cheque/bases-de-cheque.js';
import { exigirUnDecimal } from '../../formatos-de-cheque/exigir-un-decimal.js';
import { PresentadorDeFormatos } from '../../formatos-de-cheque/presentador-de-formatos.js';
import { resolverFormato } from '../../formatos-de-cheque/resolucion-de-formato.js';
import type { DependenciasDeFormatosDeCheque } from './dependencias-de-formatos-de-cheque.js';

/** Crea un formato de la cuenta: la última versión activa de una base y sus ajustes, revisados completos. */
export class CrearFormatoDeCheque {
  private readonly presentador: PresentadorDeFormatos;

  constructor(private readonly dependencias: DependenciasDeFormatosDeCheque) {
    this.presentador = new PresentadorDeFormatos(dependencias.plantillas);
  }

  /**
   * @throws NombreDeFormatoInvalido si el nombre no sirve.
   * @throws FormatoDeChequeInvalido si los ajustes no cumplen el esquema estricto.
   * @throws RecursoNoEncontrado si la base no existe; PlantillaNoDisponible si soporte la retiró.
   * @throws RecursoDuplicado si la cuenta ya tiene un formato con ese nombre.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeFormatoDeCheque): Promise<FormatoDeChequeDto> {
    const { unidadDeTrabajo, repositorio, consultas, plantillas } = this.dependencias;
    exigirUnDecimal(solicitud.ajustes);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const base = await ultimaVersionActiva(plantillas, solicitud.base);
      exigirQueCabeEnElPapel(resolverFormato(base.formato, solicitud.ajustes));
      const formato = FormatoGuardado.crear(Identificador.desde(operador.cuentaId), solicitud, base.numero);
      await repositorio.agregar(formato);
      return this.presentador.presentarUno(await consultas.obtener(formato.id.valor));
    });
  }
}
