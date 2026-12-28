import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { RegistroDiario } from '../../../dominio/registro-diario.js';
import { exigirDesdeElUltimoTraslado } from '../../../dominio/traslados-de-lote.js';
import { vigentes } from '../movimientos-de-lote/libro-del-lote.js';
import type { DependenciasDeRegistrosDiarios } from './dependencias-de-registros-diarios.js';
import { aDtoDeRegistro } from './muertes-de-la-captura.js';

/**
 * Anula un registro con su lote ya bloqueado y lo deja en la auditoría como estaba. Las muertes no se anulan: están en
 * el libro del lote.
 * @throws PeriodoCerradoEnGanaderia, AnteriorAUnTraslado, CambioSinEfecto o MotivoMuyCorto.
 */
export async function anularRegistro(
  { registros, movimientos, cierre, auditoria }: DependenciasDeRegistrosDiarios,
  operador: Operador,
  { registro, motivo }: { registro: RegistroDiario; motivo: string },
): Promise<void> {
  const { loteId, fecha } = registro.instantanea();
  await cierre.exigirAbierto(fecha);
  const libro = await movimientos.delLote(loteId);
  exigirDesdeElUltimoTraslado(vigentes(libro), fecha);
  const anterior = aDtoDeRegistro(registro, libro);
  registro.anular({ por: operador.usuarioId, en: new Date(), motivo });
  await registros.guardarAnulacion(registro);
  await auditoria.registrar({
    recurso: 'ganaderia.registros-diarios',
    registroId: anterior.id,
    accion: 'anular',
    anterior,
    motivo: registro.instantanea().motivoDeAnulacion,
  });
}
