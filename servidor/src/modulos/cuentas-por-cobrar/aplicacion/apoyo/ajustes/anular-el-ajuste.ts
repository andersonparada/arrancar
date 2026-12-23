import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AjusteDeSaldo } from '../../../dominio/ajuste-de-saldo.js';
import { AjusteAnulado } from '../../../dominio/eventos-de-saldo.js';
import { ajusteDto } from '../../dto/ajuste.dto.js';
import type { RepositorioDeAjustes } from '../../puertos/puertos-de-ajustes.js';
import { RECURSO_DE_AJUSTES } from './dependencias-de-ajustes.js';

export interface AnulacionDeAjuste {
  motivo: string;
  fecha: string;
}

/**
 * Anula un ajuste vigente (el saldo del cargo vuelve a deberse), deja el ajuste como estaba en la auditoría y
 * devuelve el evento que se publica al final.
 */
export async function anularElAjuste(
  piezas: { ajustes: RepositorioDeAjustes; auditoria: Auditoria },
  operador: Operador,
  { ajuste, motivo, fecha }: AnulacionDeAjuste & { ajuste: AjusteDeSaldo },
): Promise<AjusteAnulado> {
  await piezas.auditoria.registrar({
    recurso: RECURSO_DE_AJUSTES,
    registroId: ajuste.id,
    accion: 'anular',
    anterior: ajusteDto(ajuste),
    motivo,
  });
  await piezas.ajustes.anular(ajuste.id, { anuladoPor: operador.usuarioId, motivo });
  return new AjusteAnulado({ ...datosDelEvento(operador, ajuste), fechaDeAnulacion: fecha });
}

export const datosDelEvento = (operador: Operador, ajuste: Omit<AjusteDeSaldo, 'estado'>) => ({
  empresaId: operador.empresaId,
  ajusteId: ajuste.id,
  clienteId: ajuste.clienteId,
  documentoId: ajuste.documentoId,
  causa: ajuste.causa,
  montoCentavos: ajuste.montoCentavos,
  fecha: ajuste.fecha,
});
