import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { huellaDelFormato } from '../../../dominio/formatos-de-cheque/huella-del-formato.js';
import type { FormatoDeChequeDto } from '../../dto/formato-de-cheque.dto.js';
import { versionDeLaBase } from '../../formatos-de-cheque/bases-de-cheque.js';
import { PruebaDesactualizada } from '../../formatos-de-cheque/errores-de-adopcion.js';
import { PresentadorDeFormatos } from '../../formatos-de-cheque/presentador-de-formatos.js';
import { resolverFormatoGuardado } from '../../formatos-de-cheque/resolucion-de-formato.js';
import { formatoExistente, type DependenciasDeFormatosDeCheque } from './dependencias-de-formatos-de-cheque.js';

interface ConfirmacionDeLaPrueba {
  formatoId: string;
  /** La huella de la hoja que se imprimió. */
  huella: string;
}

/**
 * «La prueba quedó alineada»: guarda la huella que se imprimió, quién la confirmó y cuándo (S-7). Si el formato cambió entre
 * la prueba y el clic, se rechaza. Vale para todas las chequeras que lo usan sin ajuste fino.
 */
export class MarcarFormatoDeChequeProbado {
  private readonly presentador: PresentadorDeFormatos;

  constructor(private readonly dependencias: DependenciasDeFormatosDeCheque) {
    this.presentador = new PresentadorDeFormatos(dependencias.plantillas);
  }

  /**
   * @throws RecursoNoEncontrado si no existe o no es de la cuenta.
   * @throws PruebaDesactualizada si la huella ya no es la del formato actual.
   */
  ejecutar(operador: Operador, { formatoId, huella }: ConfirmacionDeLaPrueba): Promise<FormatoDeChequeDto> {
    const { unidadDeTrabajo, repositorio, consultas, plantillas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const formato = await formatoExistente(repositorio, formatoId);
      const { nombre, base, versionDeBase, ajustes } = formato.instantanea();
      const version = await versionDeLaBase(plantillas, { clave: base, numero: versionDeBase });
      const actual = huellaDelFormato(resolverFormatoGuardado({ nombre, base: version.formato, ajustes }));
      if (huella !== actual) throw new PruebaDesactualizada();
      formato.marcarProbado({ huella, por: operador.usuarioId, cuando: new Date() });
      await repositorio.guardar(formato);
      return this.presentador.presentarUno(await consultas.obtener(formatoId));
    });
  }
}
