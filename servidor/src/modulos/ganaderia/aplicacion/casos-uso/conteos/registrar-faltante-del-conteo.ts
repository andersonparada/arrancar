import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { FaltanteNoCorresponde } from '../../../dominio/errores-de-conteos.js';
import type { ResultadoDeBaja } from '../../dto/baja.dto.js';
import type { SolicitudDeFaltante } from '../../dto/conteo.dto.js';
import { conteoParaActualizar, type DependenciasDeConteos } from './dependencias-de-conteos.js';
import { faltantesDelConteo } from './faltantes-del-conteo.js';

interface Faltante {
  conteoId: string;
  solicitud: SolicitudDeFaltante;
}

export class RegistrarFaltanteDelConteo {
  constructor(private readonly dependencias: DependenciasDeConteos) {}

  /**
   * Confirma un faltante del conteo: da de baja al animal que no apareció (extravío o robo) con la fecha del conteo, con
   * las mismas reglas y avisos que cualquier baja. Pide, además de los permisos del conteo, el de dar de baja.
   * @throws RecursoNoEncontrado si el conteo no existe o no se ve.
   * @throws AccesoDenegado si falta `ganaderia.bajas.crear`.
   * @throws ConteoSinCerrar si el conteo no está cerrado.
   * @throws FaltanteNoCorresponde si el animal no es uno de los que faltaron en este conteo.
   * @throws las de `RegistrarBaja` (cierre de Ganadería, última fecha del animal, detalle de la causa…).
   */
  ejecutar(operador: Operador, { conteoId, solicitud }: Faltante): Promise<ResultadoDeBaja> {
    const { unidadDeTrabajo, repositorio, permisos, bajas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (!(await permisos.tiene(operador, 'ganaderia.bajas.crear'))) throw new AccesoDenegado();
      const conteo = await conteoParaActualizar(repositorio, conteoId);
      conteo.exigirCerrado();
      const faltantes = await faltantesDelConteo(this.dependencias, conteo);
      if (!faltantes.some((f) => f.animalId === solicitud.animalId))
        throw new FaltanteNoCorresponde('El animal no es un faltante de este conteo.');
      const { fecha } = conteo.instantanea();
      return bajas.ejecutar(operador, {
        animalId: solicitud.animalId,
        fecha,
        tipo: solicitud.tipo,
        causa: null,
        detalleDeCausa: solicitud.detalleDeCausa ?? `Faltante en el conteo del ${fecha}`,
        pesoKg: null,
        observaciones: solicitud.observaciones,
        forzarRetiro: null,
      });
    });
  }
}
