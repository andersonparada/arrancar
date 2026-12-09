import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ChequeraDto } from '../../dto/chequera.dto.js';
import { ultimaVersionActiva } from '../../formatos-de-cheque/bases-de-cheque.js';
import {
  AjustesNoCabenEnLaVersion,
  ChequeraSinPlantillaDirecta,
  VersionYaAdoptada,
} from '../../formatos-de-cheque/errores-de-adopcion.js';
import { elAjusteCabe } from '../../formatos-de-cheque/revisor-de-ajustes-finos.js';
import { chequeraExistente } from './dependencias-de-chequeras.js';
import type { DependenciasDelFormatoDeLaChequera } from './dependencias-del-formato-de-la-chequera.js';

/**
 * Una chequera con una base directa pasa a la última versión activa de esa base (sin cuerpo: el servidor la fija, S-5).
 * Revisa su ajuste fino contra la versión nueva; la huella cambia y la chequera queda sin probar. Se audita.
 */
export class AdoptarVersionDeLaChequera {
  constructor(private readonly dependencias: DependenciasDelFormatoDeLaChequera) {}

  /**
   * @throws RecursoNoEncontrado si la chequera o la base no existen; ChequeraSinPlantillaDirecta si usa un formato de la cuenta.
   * @throws PlantillaNoDisponible si soporte retiró la base; VersionYaAdoptada si ya usa la última.
   * @throws AjustesNoCabenEnLaVersion si su ajuste fino ya no cabe en la versión nueva.
   */
  ejecutar(operador: Operador, chequeraId: string): Promise<ChequeraDto> {
    const { unidadDeTrabajo, repositorio, consultas, plantillas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const chequera = await chequeraExistente(repositorio, chequeraId);
      const antes = chequera.instantanea();
      if (!antes.plantillaDeCheque) throw new ChequeraSinPlantillaDirecta();
      const ultima = await ultimaVersionActiva(plantillas, antes.plantillaDeCheque);
      if (ultima.numero === antes.versionDePlantilla) throw new VersionYaAdoptada();
      if (!elAjusteCabe({ base: ultima.formato, ajustesDeCuenta: {} }, antes.ajusteDeFormato)) {
        throw new AjustesNoCabenEnLaVersion({ deLaEmpresa: [chequera.descripcion], deOtrasEmpresas: 0 });
      }
      chequera.adoptarVersionDePlantilla(ultima.numero);
      await repositorio.guardar(chequera);
      const { serie, desde, hasta, plantillaDeCheque, versionDePlantilla } = antes;
      const { huellaProbada, probadoPor, probadoEn } = antes;
      await auditoria.registrar({
        recurso: 'bancos.chequeras',
        registroId: chequeraId,
        accion: 'adoptar',
        anterior: { serie, desde, hasta, plantillaDeCheque, versionDePlantilla, huellaProbada, probadoPor, probadoEn },
      });
      return consultas.obtener(chequeraId);
    });
  }
}
