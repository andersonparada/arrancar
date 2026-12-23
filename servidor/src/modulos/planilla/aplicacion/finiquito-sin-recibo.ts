import { FiniquitoConSalariosPendientes, type MotivoDeSalariosPendientes } from '../dominio/errores-de-finiquito.js';
import { FiniquitoSinNadiePorReintegros } from '../dominio/errores-de-reintegro-pendiente.js';
import type { PersonaSinRecibo } from './calculados.js';
import type { LectorDeHistorialDeFiniquito, RelacionPorLiquidar } from './puertos/puertos-de-finiquito.js';

/** Quienes quedan fuera de un finiquito por algo que hay que resolver (§37.29, 3); las demás siguen. */
export interface FueraDelFiniquito {
  pendientes: MotivoDeSalariosPendientes[];
  conReintegro: string[];
}

const salarios = (nombre: string) =>
  `${nombre} quedó fuera de este finiquito porque tiene salarios o novedades sin aprobar: apruébelos y vuelva a calcular`;

const dias = (nombre: string) =>
  `${nombre} quedó fuera de este finiquito porque tiene días de cuadrilla sin completar o por revisar: resuélvalos, ` +
  'apruebe la planilla que los paga y vuelva a calcular';

const avisoDeSalarios = ({ trabajadorId, motivos }: MotivoDeSalariosPendientes, nombre: string) => ({
  trabajadorId,
  codigo: 'finiquito_con_salarios_pendientes',
  aviso: motivos.includes('dias_sin_completar') ? dias(nombre) : salarios(nombre),
});

/** Sin monto ni clase; a quien no ve embargos se le agrega siempre la misma frase, para no revelar que lo es. */
function reintegro(nombre: string, verEmbargos: boolean): string {
  const texto =
    `${nombre} quedó fuera de este finiquito: la empresa le debe un reintegro. Páguelo y vuelva a calcular; o, para ` +
    'pagarlo en este finiquito, anúlelo, regístrelo enseguida con "Devolverlo con el finiquito" y vuelva a calcular';
  return verEmbargos ? texto : `${texto}. Si no lo encuentra en sus descuentos, pídalo a quien administra la planilla`;
}

/** Cada persona fuera con su motivo y su salida; con dos motivos, salen los dos. */
export async function avisosDeQuienQuedaFuera(
  historial: Pick<LectorDeHistorialDeFiniquito, 'nombres'>,
  fuera: FueraDelFiniquito,
  { verEmbargos }: { verEmbargos: boolean },
): Promise<PersonaSinRecibo[]> {
  const ids = [...fuera.pendientes.map(({ trabajadorId }) => trabajadorId), ...fuera.conReintegro];
  const nombres = await historial.nombres(ids);
  const nombreDe = (id: string) => nombres.get(id) ?? 'Una persona';
  return [
    ...fuera.pendientes.map((persona) => avisoDeSalarios(persona, nombreDe(persona.trabajadorId))),
    ...fuera.conReintegro.map((trabajadorId) => ({
      trabajadorId,
      codigo: 'finiquito_con_reintegro_por_pagar',
      aviso: reintegro(nombreDe(trabajadorId), verEmbargos),
    })),
  ];
}

/** Si no queda nadie, el rechazo dice el motivo y la salida de cada persona. @throws siempre */
export function exigirAlguienPorLiquidar(
  liquidables: readonly RelacionPorLiquidar[],
  fuera: FueraDelFiniquito,
  sinRecibo: readonly PersonaSinRecibo[],
): void {
  if (liquidables.length > 0) return;
  const mensaje = sinRecibo.flatMap(({ aviso }) => aviso ?? []).join('. ');
  if (fuera.conReintegro.length > 0) throw new FiniquitoSinNadiePorReintegros(mensaje, fuera.conReintegro);
  throw new FiniquitoConSalariosPendientes(fuera.pendientes, mensaje);
}
