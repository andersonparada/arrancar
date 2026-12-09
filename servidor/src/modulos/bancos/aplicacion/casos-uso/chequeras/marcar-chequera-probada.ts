import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ChequeraDto } from '../../dto/chequera.dto.js';
import { PruebaDesactualizada } from '../../formatos-de-cheque/errores-de-adopcion.js';
import { ResolutorDeFormatoDeChequera } from '../../formatos-de-cheque/resolutor-de-formato-de-chequera.js';
import { chequeraExistente } from './dependencias-de-chequeras.js';
import {
  capasGuardadasDe,
  type DependenciasDelFormatoDeLaChequera,
} from './dependencias-del-formato-de-la-chequera.js';

interface ConfirmacionDeLaPrueba {
  chequeraId: string;
  /** La huella de la hoja que se imprimió. */
  huella: string;
}

/**
 * «La prueba quedó alineada» de una chequera (con o sin ajuste fino): guarda la huella del formato resuelto con las tres
 * capas, quién la confirmó y cuándo. Si algo cambió entre la prueba y el clic, se rechaza.
 */
export class MarcarChequeraProbada {
  private readonly resolutor: ResolutorDeFormatoDeChequera;

  constructor(private readonly dependencias: DependenciasDelFormatoDeLaChequera) {
    this.resolutor = new ResolutorDeFormatoDeChequera(dependencias.repositorioDeFormatos, dependencias.plantillas);
  }

  /**
   * @throws RecursoNoEncontrado si la chequera no existe; ChequeraSinFormatoDeImpresion si no tiene formato.
   * @throws PruebaDesactualizada si la huella ya no es la del formato actual de la chequera.
   */
  ejecutar(operador: Operador, { chequeraId, huella }: ConfirmacionDeLaPrueba): Promise<ChequeraDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const chequera = await chequeraExistente(repositorio, chequeraId);
      const resuelto = await this.resolutor.resolver(capasGuardadasDe(chequera));
      if (huella !== resuelto.huella) throw new PruebaDesactualizada();
      chequera.marcarProbada({ huella, por: operador.usuarioId, cuando: new Date() });
      await repositorio.guardar(chequera);
      return consultas.obtener(chequeraId);
    });
  }
}
