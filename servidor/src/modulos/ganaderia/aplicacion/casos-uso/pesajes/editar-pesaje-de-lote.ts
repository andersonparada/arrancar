import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PesajeDeLoteDto, SolicitudDePesajeDeLote } from '../../dto/pesaje.dto.js';
import { conAviso } from './cabezas-del-pesaje.js';
import { pesajeDeLoteExistente, type DependenciasDePesajesDeLote } from './dependencias-de-pesajes.js';
import { exigirQueElLotePuedaPesarse } from './registrar-pesaje-de-lote.js';

export class EditarPesajeDeLote {
  constructor(private readonly dependencias: DependenciasDePesajesDeLote) {}

  /**
   * Corrige las cabezas pesadas, el peso total, la fecha o las observaciones; queda en la auditoría (`corregir`) cómo
   * estaba.
   * @throws RecursoNoEncontrado si no existe o no se ve.
   * @throws LoteCerrado, FechaFutura, PesajeDeLoteInvalido o CambioSinEfecto si no cumple las reglas.
   * @throws RecursoDuplicado si el lote ya tiene otro pesaje en la nueva fecha.
   */
  ejecutar(operador: Operador, pesajeId: string, solicitud: SolicitudDePesajeDeLote): Promise<PesajeDeLoteDto> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const pesaje = await pesajeDeLoteExistente(repositorio, pesajeId);
      const loteId = pesaje.instantanea().loteId;
      const pedido = { operador, loteId, pesaje: solicitud };
      const aviso = await exigirQueElLotePuedaPesarse(this.dependencias, pedido);
      const anterior = await consultas.obtener(pesajeId);
      pesaje.corregir(solicitud);
      await repositorio.guardar(pesaje);
      const registro = { recurso: 'ganaderia.pesajes', registroId: pesajeId, accion: 'corregir', anterior } as const;
      await auditoria.registrar(registro);
      return conAviso(await consultas.obtener(pesajeId), aviso);
    });
  }
}
