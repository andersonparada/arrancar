import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { LoteConAnimales } from '../../../dominio/errores-de-lotes.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import type { LoteDto, SolicitudDeCierreDeLote } from '../../dto/lote.dto.js';
import { loteExistente, type DependenciasDeLotes } from './dependencias-de-lotes.js';

interface CierreDeLote {
  loteId: string;
  solicitud: SolicitudDeCierreDeLote;
}

export class CerrarLote {
  constructor(private readonly dependencias: DependenciasDeLotes) {}

  /**
   * Cierra el lote (queda en la auditoría con cómo estaba).
   * @throws RecursoNoEncontrado si no existe o no se ve.
   * @throws LoteConAnimales si todavía tiene animales.
   * @throws FechaFutura, LoteInvalido o CambioSinEfecto si no cumple las reglas.
   */
  ejecutar(operador: Operador, { loteId, solicitud }: CierreDeLote): Promise<LoteDto> {
    const { unidadDeTrabajo, repositorio, consultas, pertenencias, auditoria, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirFechaNoFutura(solicitud.fecha, await reloj.hoy(operador), 'Fecha de cierre');
      const lote = await loteExistente(repositorio, loteId);
      const anterior = await consultas.obtener(loteId);
      if ((await pertenencias.cabezasVigentes(loteId)) > 0)
        throw new LoteConAnimales('El lote todavía tiene animales: sáquelos antes de cerrarlo.');
      lote.cerrar(solicitud.fecha, await pertenencias.historiaDelLote(loteId));
      await repositorio.guardar(lote);
      await auditoria.registrar({ recurso: 'ganaderia.lotes', registroId: loteId, accion: 'cerrar', anterior });
      return consultas.obtener(loteId);
    });
  }
}
