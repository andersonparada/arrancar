import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FormatoGuardado } from '../../../dominio/formato-guardado.js';
import { exigirQueCabeEnElPapel } from '../../../dominio/formatos-de-cheque/limites-del-papel.js';
import type { VersionDePlantilla } from '../../../dominio/formatos-de-cheque/version-de-plantilla.js';
import type { FormatoDeChequeDto, SolicitudDeFormatoDeCheque } from '../../dto/formato-de-cheque.dto.js';
import { ultimaVersionActiva, versionDeLaBase } from '../../formatos-de-cheque/bases-de-cheque.js';
import { AjustesNoCabenEnElFormato, FormatoConAjustesFinos } from '../../formatos-de-cheque/errores-de-adopcion.js';
import { exigirUnDecimal } from '../../formatos-de-cheque/exigir-un-decimal.js';
import { PresentadorDeFormatos } from '../../formatos-de-cheque/presentador-de-formatos.js';
import { resolverFormato } from '../../formatos-de-cheque/resolucion-de-formato.js';
import { hayQueNoCaben, RevisorDeAjustesFinos } from '../../formatos-de-cheque/revisor-de-ajustes-finos.js';
import { formatoExistente, type DependenciasDeFormatosDeCheque } from './dependencias-de-formatos-de-cheque.js';

interface CambioDeFormatoDeCheque {
  formatoId: string;
  solicitud: SolicitudDeFormatoDeCheque;
}

/**
 * Cambia el nombre, la base o los ajustes. El formato sigue en su versión de la base (solo `adoptar` la cambia); si cambia
 * de base toma la última activa de la nueva. Las chequeras de la cuenta con ajuste fino se revisan contra el resultado.
 */
export class ActualizarFormatoDeCheque {
  private readonly presentador: PresentadorDeFormatos;
  private readonly revisor: RevisorDeAjustesFinos;

  constructor(private readonly dependencias: DependenciasDeFormatosDeCheque) {
    this.presentador = new PresentadorDeFormatos(dependencias.plantillas);
    this.revisor = new RevisorDeAjustesFinos(dependencias.ajustesFinos, dependencias.chequeras);
  }

  /**
   * @throws RecursoNoEncontrado si no existe o no es de la cuenta.
   * @throws NombreDeFormatoInvalido o FormatoDeChequeInvalido si los datos no sirven.
   * @throws FormatoConAjustesFinos si cambia de base y alguna chequera lo ajusta.
   * @throws AjustesNoCabenEnElFormato si el ajuste fino de alguna chequera ya no cabe con los ajustes nuevos.
   * @throws RecursoDuplicado si otro formato de la cuenta tiene ese nombre.
   */
  async ejecutar(operador: Operador, { formatoId, solicitud }: CambioDeFormatoDeCheque): Promise<FormatoDeChequeDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    exigirUnDecimal(solicitud.ajustes);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const formato = await formatoExistente(repositorio, formatoId);
      const version = await this.versionDestino(formato, solicitud);
      exigirQueCabeEnElPapel(resolverFormato(version.formato, solicitud.ajustes));
      await this.revisarChequeras({ operador, formato, solicitud, version });
      formato.cambiarDatos(solicitud, version.numero);
      await repositorio.guardar(formato);
      return this.presentador.presentarUno(await consultas.obtener(formatoId));
    });
  }

  /** La misma versión si la base no cambia; la última activa de la base nueva si cambia (y entonces nadie la ajusta). */
  private async versionDestino(formato: FormatoGuardado, solicitud: SolicitudDeFormatoDeCheque) {
    const { plantillas, ajustesFinos } = this.dependencias;
    const { id, base, versionDeBase } = formato.instantanea();
    if (solicitud.base === base) return versionDeLaBase(plantillas, { clave: base, numero: versionDeBase });
    const ajustadas = (await ajustesFinos.de(id.valor)).length;
    if (ajustadas > 0) throw new FormatoConAjustesFinos(ajustadas);
    return ultimaVersionActiva(plantillas, solicitud.base);
  }

  private async revisarChequeras(cambio: RevisionDelCambio): Promise<void> {
    const { operador, formato, solicitud, version } = cambio;
    const { id, ajustes } = formato.instantanea();
    if (JSON.stringify(ajustes) === JSON.stringify(solicitud.ajustes)) return;
    const capas = { base: version.formato, ajustesDeCuenta: solicitud.ajustes };
    const noCaben = await this.revisor.queNoCaben(operador, id.valor, capas);
    if (hayQueNoCaben(noCaben)) throw new AjustesNoCabenEnElFormato(noCaben);
  }
}

interface RevisionDelCambio {
  operador: Operador;
  formato: FormatoGuardado;
  solicitud: SolicitudDeFormatoDeCheque;
  version: VersionDePlantilla;
}
