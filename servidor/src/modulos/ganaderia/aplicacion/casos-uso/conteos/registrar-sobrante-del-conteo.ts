import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { SobranteNoCorresponde } from '../../../dominio/errores-de-conteos.js';
import type { SolicitudDeSobrante } from '../../dto/conteo.dto.js';
import type { LibroDeLoteDto } from '../../dto/movimiento-de-lote.dto.js';
import { conteoParaActualizar, type DependenciasDeConteos } from './dependencias-de-conteos.js';
import { diferenciaPendiente } from './diferencia-de-lote.js';

interface Sobrante {
  conteoId: string;
  solicitud: SolicitudDeSobrante;
}

export class RegistrarSobranteDelConteo {
  constructor(private readonly dependencias: DependenciasDeConteos) {}

  /**
   * Confirma que en un lote sobraron cabezas: las anota como otra alta con la fecha del conteo. Pide, además de los
   * permisos del conteo, el de dar de alta.
   * @throws AccesoDenegado si falta `ganaderia.animales.crear`.
   * @throws RecursoNoEncontrado o ConteoSinCerrar.
   * @throws SobranteNoCorresponde si no sobran tantas cabezas sin anotar en ese lote.
   * @throws las de `RegistrarEntradaDeCabezas`.
   */
  ejecutar(operador: Operador, { conteoId, solicitud }: Sobrante): Promise<LibroDeLoteDto> {
    const { unidadDeTrabajo, repositorio, permisos, libro, entradas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (!(await permisos.tiene(operador, 'ganaderia.animales.crear'))) throw new AccesoDenegado();
      const conteo = await conteoParaActualizar(repositorio, conteoId);
      conteo.exigirCerrado();
      const { loteId, categoria, cabezas, claveDeCaptura } = solicitud;
      await libro.bloquear([loteId]);
      // Con la clave ya guardada es el reintento: la entrada lo reconoce sola.
      if ((await libro.porClave(claveDeCaptura)).length === 0) {
        const corte = { loteId, categoria, clase: 'sobrante' as const };
        const pendiente = await diferenciaPendiente(this.dependencias, conteo, corte);
        if (cabezas > pendiente)
          throw new SobranteNoCorresponde(`En ese lote quedan ${pendiente} cabezas sobrantes por anotar.`);
      }
      const { fecha } = conteo.instantanea();
      const detalle = solicitud.detalle ?? `Sobrante en el conteo del ${fecha}`;
      const entrada = { tipo: 'otra_alta' as const, fecha, categoria, cabezas, detalle, claveDeCaptura };
      return entradas.ejecutar(operador, { loteId, solicitud: { ...entrada, pesoTotalKg: null, conteoId } });
    });
  }
}
