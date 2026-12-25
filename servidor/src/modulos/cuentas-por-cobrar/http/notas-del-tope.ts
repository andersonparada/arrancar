import type { ReporteDeCobrosDirectosDto } from '../aplicacion/casos-uso/cobros/reporte-de-cobros-directos.js';

const autorizacionDe = ({ autoaprobado, autorizadoPor }: CambioDeTope) => {
  if (autoaprobado) return 'autoaprobado';
  return autorizadoPor ? `autorizó ${autorizadoPor}` : 'sin segunda persona';
};

type CambioDeTope = NonNullable<ReporteDeCobrosDirectosDto['topeDirecto']['ultimoCambio']>;

/** La fecha y hora de Guatemala de un instante, como se escriben en las notas. */
const enGuatemala = (instante: string) =>
  new Date(instante).toLocaleString('es-GT', { timeZone: 'America/Guatemala', hourCycle: 'h23' });

/** El tope vigente del cobro sin caja ni banco y quién lo cambió, para las notas de la hoja. */
export function notasDelTope({ topeDirecto: { monto, ultimoCambio } }: ReporteDeCobrosDirectosDto): string[] {
  const vigente = `Tope del cobro sin caja ni banco: Q ${monto}`;
  if (!ultimoCambio) return [`${vigente}; nunca se ha cambiado.`];
  const { fecha, cambiadoPor, de, a, motivo } = ultimoCambio;
  const cambio = `Último cambio: ${enGuatemala(fecha)}, ${cambiadoPor ?? 'sin nombre'}, de Q ${de} a Q ${a}`;
  return [vigente, `${cambio}; motivo: ${motivo ?? ''}; ${autorizacionDe(ultimoCambio)}.`];
}
