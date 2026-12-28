import { anclaDelDescanso, diaDeDescansoDe } from '../dominio/calculo/calendario-de-calculo.js';
import { GrupoDePagoInvalido, type DatosDeGrupoDePago } from '../dominio/grupo-de-pago.js';
import type { SolicitudDeGrupoDePago } from './dto/grupo-de-pago.dto.js';

const DOMINGO = 0;

type Anterior = Pick<DatosDeGrupoDePago, 'fechaAncla' | 'periodicidad'>;

const esDeLargoFijo = (periodicidad: DatosDeGrupoDePago['periodicidad']): boolean =>
  periodicidad === 'semanal' || periodicidad === 'catorcenal';

/**
 * La fecha ancla que se guarda. En semanales y catorcenales es el primer día de un período, que escribe el usuario; en
 * quincenales y mensuales sale de su día de descanso, y con el mismo descanso no se mueve.
 * @throws GrupoDePagoInvalido si un semanal o catorcenal no la trae.
 */
function anclaDe(solicitud: SolicitudDeGrupoDePago, anterior?: Anterior): string {
  if (esDeLargoFijo(solicitud.periodicidad)) {
    if (solicitud.fechaAncla) return solicitud.fechaAncla;
    throw new GrupoDePagoInvalido('Escriba el primer día de un período de pago.', { campo: 'fechaAncla' });
  }
  const descanso = solicitud.diaDeDescanso ?? (anterior === undefined ? DOMINGO : diaDeDescansoDe(anterior.fechaAncla));
  if (anterior !== undefined && diaDeDescansoDe(anterior.fechaAncla) === descanso) return anterior.fechaAncla;
  return anclaDelDescanso(descanso);
}

/** Convierte lo que llega del usuario en datos del dominio; `anterior` es el grupo que se cambia. */
export function datosDeGrupoDePago(solicitud: SolicitudDeGrupoDePago, anterior?: Anterior): DatosDeGrupoDePago {
  const { diaDeDescanso: _diaDeDescanso, ...datos } = solicitud;
  return { ...datos, fechaAncla: anclaDe(solicitud, anterior) };
}
