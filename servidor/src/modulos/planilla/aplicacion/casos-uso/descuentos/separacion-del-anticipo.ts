import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { SolicitudDeAnticipo } from '../../dto/descuento.dto.js';
import type { ConsultasDeDescuentos, PoliticasDeAnticipos } from '../../puertos/puertos-de-descuentos.js';
import type { OrdenesABancos } from '../../puertos/puertos-de-pagos.js';
import { exigirBancos } from '../pagos/dependencias-de-pagos.js';
import { RECURSO_DE_DESCUENTOS } from './dependencias-de-descuentos.js';

/** `bloquear`: otra persona paga el anticipo; `avisar`: se registra y se paga a la vez, con aviso y rastro. */
export type SeparacionDeAnticipos = 'bloquear' | 'avisar';

export interface DecisionDeSeparacion {
  separacion: SeparacionDeAnticipos;
  advertencias: AvisoDePago[];
}

interface Lectura {
  bancos: OrdenesABancos;
  politicas: PoliticasDeAnticipos;
  consultas: Pick<ConsultasDeDescuentos, 'nombreDelTrabajador'>;
}

/**
 * Cómo se separan las funciones al registrar este anticipo (§31.3): si Bancos aplica su aprobación al pago, siempre
 * `bloquear` (otra persona lo paga, como en los retiros); si no, lo que diga `planilla.anticipos.separacion_de_funciones`.
 * @throws RequiereBancos si la forma es de banco y Bancos no está activo; RecursoNoEncontrado si no ve a la persona.
 */
export async function separacionDelAnticipo(
  dependencias: Lectura,
  datos: { operador: Operador; solicitud: SolicitudDeAnticipo; montoCentavos: number; fecha: string },
): Promise<DecisionDeSeparacion> {
  const { operador, solicitud, montoCentavos, fecha } = datos;
  const configurada = await dependencias.politicas.separacionDeFunciones(operador);
  if (solicitud.forma === 'efectivo_sin_banco') return { separacion: configurada, advertencias: [] };
  await exigirBancos(dependencias.bancos, operador);
  const beneficiario = await dependencias.consultas.nombreDelTrabajador(solicitud.trabajadorId);
  if (beneficiario === null) throw new RecursoNoEncontrado('El trabajador');
  const tipo = solicitud.forma === 'cheque' ? 'cheque' : 'nota_de_debito';
  const decision = await dependencias.bancos.evaluarAprobacion(operador, { tipo, beneficiario, montoCentavos, fecha });
  if (!decision.aplica) return { separacion: configurada, advertencias: [] };
  return {
    separacion: 'bloquear',
    advertencias: [{ codigo: 'requiere_aprobacion_en_bancos', detalle: `${decision.aprobadores}` }],
  };
}

/**
 * Quien registra y paga a la vez (con `avisar`): deja la entrada `autorizar` de la auditoría, con su motivo si lo hay, y
 * devuelve el aviso `registra_y_paga` para la respuesta.
 */
export async function dejarRastroDeRegistroYPago(
  auditoria: Auditoria,
  datos: { operador: Operador; creado: { id: string }; motivo?: string | null; conBancosActivo?: boolean },
): Promise<AvisoDePago> {
  const { operador, creado, motivo, conBancosActivo } = datos;
  const correccion = conBancosActivo ? { correccion: 'efectivo_sin_banco_con_bancos_activo' } : {};
  await auditoria.registrar({
    recurso: RECURSO_DE_DESCUENTOS,
    registroId: creado.id,
    accion: 'autorizar',
    anterior: { conflicto: 'registra_y_paga', usuarioId: operador.usuarioId, ...correccion },
    motivo: motivo?.trim() || null,
  });
  return { codigo: 'registra_y_paga', detalle: 'Usted registró este anticipo y también lo pagó' };
}
