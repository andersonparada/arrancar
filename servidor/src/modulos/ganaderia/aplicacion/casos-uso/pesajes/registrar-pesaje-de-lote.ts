import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { LoteCerrado } from '../../../dominio/errores-de-lotes.js';
import { PesajeDeLoteInvalido } from '../../../dominio/errores-de-pesajes.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import { PesajeDeLote } from '../../../dominio/pesaje-de-lote.js';
import { PesajeDeLoteYaRegistrado } from '../../errores-de-pesajes.js';
import type { PesajeDeLoteDto, SolicitudDePesajeDeLote } from '../../dto/pesaje.dto.js';
import { loteExistente } from '../lotes/dependencias-de-lotes.js';
import { conAviso, revisarCabezasPesadas } from './cabezas-del-pesaje.js';
import type { DependenciasDePesajesDeLote } from './dependencias-de-pesajes.js';

/**
 * El lote debe estar abierto, la fecha no puede ser futura ni anterior al inicio del lote y no se pesan más cabezas de
 * las que tenía ese día. Lo usan registrar y editar.
 * @returns el aviso de las cabezas cuando no se puede saber con certeza cuántas había; si no, `null`.
 * @throws LoteCerrado, FechaFutura o PesajeDeLoteInvalido si no cumple.
 */
export async function exigirQueElLotePuedaPesarse(
  dependencias: DependenciasDePesajesDeLote,
  { operador, loteId, pesaje }: { operador: Operador; loteId: string; pesaje: SolicitudDePesajeDeLote },
): Promise<string | null> {
  const { fecha } = pesaje;
  const lote = (await loteExistente(dependencias.lotes, loteId)).instantanea();
  if (lote.estado === 'cerrado') throw new LoteCerrado('El lote está cerrado: reábralo primero.');
  exigirFechaNoFutura(fecha, await dependencias.reloj.hoy(operador), 'Fecha del pesaje');
  if (fecha < lote.fechaDeInicio) throw new PesajeDeLoteInvalido('El pesaje no puede ser anterior al inicio del lote.');
  return revisarCabezasPesadas(dependencias, lote, pesaje);
}

export class RegistrarPesajeDeLote {
  constructor(private readonly dependencias: DependenciasDePesajesDeLote) {}

  /**
   * Registra el peso de un grupo de cabezas del lote: todas las que pasaron por la báscula o una muestra. El promedio
   * sale de las cabezas pesadas.
   * @throws RecursoNoEncontrado si el lote no existe o no se ve.
   * @throws LoteCerrado, FechaFutura o PesajeDeLoteInvalido si no cumple las reglas.
   * @throws PesajeDeLoteYaRegistrado si el lote ya tiene un pesaje ese día.
   */
  ejecutar(operador: Operador, loteId: string, solicitud: SolicitudDePesajeDeLote): Promise<PesajeDeLoteDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const pedido = { operador, loteId, pesaje: solicitud };
      const aviso = await exigirQueElLotePuedaPesarse(this.dependencias, pedido);
      const pesaje = PesajeDeLote.registrar(Identificador.desde(operador.empresaId), loteId, solicitud);
      if (!(await repositorio.agregar(pesaje)))
        throw new PesajeDeLoteYaRegistrado(`El lote ya tiene un pesaje el ${solicitud.fecha}.`);
      return conAviso(await consultas.obtener(pesaje.id.valor), aviso);
    });
  }
}
