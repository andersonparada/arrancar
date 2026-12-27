import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Conteo } from '../../../dominio/conteo.js';
import { FaltanteNoCorresponde } from '../../../dominio/errores-de-conteos.js';
import type { ResultadoDeBaja } from '../../dto/baja.dto.js';
import type {
  SolicitudDeFaltante,
  SolicitudDeFaltanteDeAnimal,
  SolicitudDeFaltanteDeLote,
} from '../../dto/conteo.dto.js';
import { conteoParaActualizar, type DependenciasDeConteos } from './dependencias-de-conteos.js';
import { diferenciaPendiente } from './diferencia-de-lote.js';
import { faltantesDelConteo } from './faltantes-del-conteo.js';

interface Faltante {
  conteoId: string;
  solicitud: SolicitudDeFaltante;
}

/** Lo que comparten la baja de un animal y la de cabezas que faltaron. */
function datosDeLaBaja(conteo: Conteo, { tipo, detalleDeCausa, observaciones }: SolicitudDeFaltante) {
  const { fecha } = conteo.instantanea();
  const detalle = detalleDeCausa ?? `Faltante en el conteo del ${fecha}`;
  return { fecha, tipo, causa: null, detalleDeCausa: detalle, pesoKg: null, observaciones, forzarRetiro: null };
}

export class RegistrarFaltanteDelConteo {
  constructor(private readonly dependencias: DependenciasDeConteos) {}

  /**
   * Confirma un faltante del conteo: da de baja al animal que no apareció, o las cabezas que faltan en un lote (extravío
   * o robo), con la fecha del conteo y las mismas reglas y avisos que cualquier baja. Pide, además de los permisos del
   * conteo, el de dar de baja.
   * @throws RecursoNoEncontrado si el conteo no existe o no se ve.
   * @throws AccesoDenegado si falta `ganaderia.bajas.crear`.
   * @throws ConteoSinCerrar si el conteo no está cerrado.
   * @throws FaltanteNoCorresponde si el animal no es uno de los que faltaron o el lote no tiene tantos sin anotar.
   * @throws las de `RegistrarBaja` (cierre de Ganadería, última fecha del animal, detalle de la causa…).
   */
  ejecutar(operador: Operador, { conteoId, solicitud }: Faltante): Promise<ResultadoDeBaja> {
    const { unidadDeTrabajo, repositorio, permisos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (!(await permisos.tiene(operador, 'ganaderia.bajas.crear'))) throw new AccesoDenegado();
      const conteo = await conteoParaActualizar(repositorio, conteoId);
      conteo.exigirCerrado();
      return 'loteId' in solicitud
        ? this.deLote(operador, conteo, solicitud)
        : this.deAnimal(operador, conteo, solicitud);
    });
  }

  private async deAnimal(
    operador: Operador,
    conteo: Conteo,
    solicitud: SolicitudDeFaltanteDeAnimal,
  ): Promise<ResultadoDeBaja> {
    const faltantes = await faltantesDelConteo(this.dependencias, conteo);
    if (!faltantes.some((f) => f.animalId === solicitud.animalId))
      throw new FaltanteNoCorresponde('El animal no es un faltante de este conteo.');
    const { animalId } = solicitud;
    return this.dependencias.bajas.ejecutar(operador, { animalId, ...datosDeLaBaja(conteo, solicitud) });
  }

  private async deLote(
    operador: Operador,
    conteo: Conteo,
    solicitud: SolicitudDeFaltanteDeLote,
  ): Promise<ResultadoDeBaja> {
    const { libro, bajas } = this.dependencias;
    const { loteId, categoria, cabezas, claveDeCaptura } = solicitud;
    await libro.bloquear([loteId]);
    // Con la clave ya guardada es el reintento: la baja lo reconoce sola.
    if ((await libro.porClave(claveDeCaptura)).length === 0) {
      const corte = { loteId, categoria, clase: 'faltante' as const };
      const pendiente = await diferenciaPendiente(this.dependencias, conteo, corte);
      if (cabezas > pendiente)
        throw new FaltanteNoCorresponde(`En ese lote quedan ${pendiente} cabezas faltantes por anotar.`);
    }
    const lote = { loteId, categoria, cabezas, claveDeCaptura, conteoId: conteo.id.valor };
    return bajas.ejecutar(operador, { ...lote, ...datosDeLaBaja(conteo, solicitud) });
  }
}
