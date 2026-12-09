import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirQueCabeEnElPapel } from '../../../dominio/formatos-de-cheque/limites-del-papel.js';
import type { VersionDePlantilla } from '../../../dominio/formatos-de-cheque/version-de-plantilla.js';
import type { FormatoDeChequeDto } from '../../dto/formato-de-cheque.dto.js';
import {
  AjustesNoCabenEnLaVersion,
  VersionDeBaseNoAdoptable,
  VersionYaAdoptada,
} from '../../formatos-de-cheque/errores-de-adopcion.js';
import { PresentadorDeFormatos } from '../../formatos-de-cheque/presentador-de-formatos.js';
import { resolverFormato } from '../../formatos-de-cheque/resolucion-de-formato.js';
import { hayQueNoCaben, RevisorDeAjustesFinos } from '../../formatos-de-cheque/revisor-de-ajustes-finos.js';
import { formatoExistente, type DependenciasDeFormatosDeCheque } from './dependencias-de-formatos-de-cheque.js';

interface AdopcionDeVersion {
  formatoId: string;
  version: number;
}

/**
 * Pasa el formato a la última versión activa de su base, con un clic (P-13.1 = A): la huella cambia y el formato y las
 * chequeras que lo ajustan quedan sin probar. Antes revisa el ajuste fino de todas esas chequeras (S-1). Se audita (S-7).
 */
export class AdoptarVersionDelFormato {
  private readonly presentador: PresentadorDeFormatos;
  private readonly revisor: RevisorDeAjustesFinos;

  constructor(private readonly dependencias: DependenciasDeFormatosDeCheque) {
    this.presentador = new PresentadorDeFormatos(dependencias.plantillas);
    this.revisor = new RevisorDeAjustesFinos(dependencias.ajustesFinos, dependencias.chequeras);
  }

  /**
   * @throws RecursoNoEncontrado si el formato no existe o no es de la cuenta.
   * @throws VersionDeBaseNoAdoptable si no es la última versión, o está inactiva; VersionYaAdoptada si ya la usa.
   * @throws FormatoDeChequeInvalido o CampoFueraDelPapel si los ajustes de la cuenta no sirven con la versión nueva.
   * @throws AjustesNoCabenEnLaVersion si el ajuste fino de alguna chequera (de cualquier empresa) ya no cabe.
   */
  ejecutar(operador: Operador, { formatoId, version }: AdopcionDeVersion): Promise<FormatoDeChequeDto> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria, plantillas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const formato = await formatoExistente(repositorio, formatoId);
      const { base, versionDeBase, ajustes } = formato.instantanea();
      const ultima = await plantillas.ultimaVersion(base);
      this.exigirAdoptable({ ultima, pedida: version, actual: versionDeBase });
      exigirQueCabeEnElPapel(resolverFormato(ultima!.formato, ajustes));
      const noCaben = await this.revisor.queNoCaben(operador, formatoId, {
        base: ultima!.formato,
        ajustesDeCuenta: ajustes,
      });
      if (hayQueNoCaben(noCaben)) throw new AjustesNoCabenEnLaVersion(noCaben);
      const anterior = await consultas.obtener(formatoId);
      formato.adoptarVersion(version);
      await repositorio.guardar(formato);
      await auditoria.registrar({
        recurso: 'bancos.formatos-de-cheque',
        registroId: formatoId,
        accion: 'adoptar',
        anterior,
      });
      return this.presentador.presentarUno(await consultas.obtener(formatoId));
    });
  }

  private exigirAdoptable(datos: { ultima: VersionDePlantilla | null; pedida: number; actual: number }): void {
    const { ultima, pedida, actual } = datos;
    if (!ultima?.activa || ultima.numero !== pedida) throw new VersionDeBaseNoAdoptable();
    if (pedida === actual) throw new VersionYaAdoptada();
  }
}
