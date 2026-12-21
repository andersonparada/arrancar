import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { AbonaQuienRegistroOPago, AnulaQuienAbono } from '../../../dominio/abonos/errores-de-abono.js';
import type { ConflictoDeAbono } from '../../../dominio/abonos/separacion-de-funciones-del-abono.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { PoliticasDeAnticipos } from '../../puertos/puertos-de-descuentos.js';
import { RECURSO_DE_DESCUENTOS } from '../descuentos/dependencias-de-descuentos.js';

interface Dependencias {
  auditoria: Auditoria;
  politicas: Pick<PoliticasDeAnticipos, 'separacionDeFunciones'>;
}

const DETALLES: Record<ConflictoDeAbono['codigo'], string> = {
  abona_quien_registro_o_pago: 'Usted registró o pagó este descuento y también registra el abono en efectivo',
  anula_quien_abono: 'Usted registró este abono y también lo anula',
};

/**
 * Aplica `planilla.anticipos.separacion_de_funciones` a un conflicto de abono (decisión 12 de §37.11). Sin conflicto no hace
 * nada. Con `bloquear` rechaza, sin decir quién fue la otra persona. Con `avisar` lo permite: deja la entrada `autorizar`
 * (con los dos usuarios y el motivo) en la misma transacción y devuelve el aviso. El superacceso no queda exento: se compara
 * la identidad guardada con la de quien actúa.
 * @throws AbonaQuienRegistroOPago o AnulaQuienAbono
 */
export async function aplicarSeparacionDelAbono(
  dependencias: Dependencias,
  datos: { operador: Operador; descuentoId: string; conflicto: ConflictoDeAbono | null; motivo: string },
): Promise<AvisoDePago[]> {
  const { operador, descuentoId, conflicto, motivo } = datos;
  if (conflicto === null) return [];
  if ((await dependencias.politicas.separacionDeFunciones(operador)) === 'bloquear') {
    throw conflicto.codigo === 'anula_quien_abono' ? new AnulaQuienAbono() : new AbonaQuienRegistroOPago();
  }
  await dependencias.auditoria.registrar({
    recurso: RECURSO_DE_DESCUENTOS,
    registroId: descuentoId,
    accion: 'autorizar',
    anterior: { conflicto: conflicto.codigo, usuarioId: operador.usuarioId, ...conflicto.otras },
    motivo,
  });
  return [{ codigo: conflicto.codigo, detalle: DETALLES[conflicto.codigo] }];
}
