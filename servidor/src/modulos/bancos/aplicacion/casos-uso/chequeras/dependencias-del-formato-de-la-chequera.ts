import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { Chequera } from '../../../dominio/chequera.js';
import type { CapasGuardadasDeLaChequera } from '../../formatos-de-cheque/resolutor-de-formato-de-chequera.js';
import type { ConsultasChequeras } from '../../puertos/consultas-chequeras.js';
import type { LugarDeEmision } from '../../puertos/lugar-de-emision.js';
import type { RepositorioChequeras } from '../../puertos/repositorio-chequeras.js';
import type { RepositorioDePlantillasDeCheque } from '../../puertos/repositorio-de-plantillas-de-cheque.js';
import type { RepositorioFormatosDeCheque } from '../../puertos/repositorio-formatos-de-cheque.js';

/** Lo que usan los casos de uso del formato de una chequera: asignarlo, ajustarlo, adoptar su versión y probarlo. */
export interface DependenciasDelFormatoDeLaChequera {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioChequeras;
  repositorioDeFormatos: RepositorioFormatosDeCheque;
  consultas: ConsultasChequeras;
  plantillas: RepositorioDePlantillasDeCheque;
  auditoria: Auditoria;
  reloj: Reloj;
  lugarDeEmision: LugarDeEmision;
}

/** Las capas de la chequera como están guardadas, para resolverlas. */
export function capasGuardadasDe(chequera: Chequera): CapasGuardadasDeLaChequera {
  const { formatoDeChequeId, plantillaDeCheque, versionDePlantilla, ajusteDeFormato, huellaProbada } =
    chequera.instantanea();
  return {
    descripcion: chequera.descripcion,
    formatoDeChequeId,
    plantillaDeCheque,
    versionDePlantilla,
    ajusteDeFormato,
    huellaProbada,
  };
}
