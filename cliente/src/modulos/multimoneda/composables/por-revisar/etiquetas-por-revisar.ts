import type { MotivoDeRevision, OperacionPorRevisar } from '../../servicios/diferencial.api';

/** Por qué se marcó la operación, dicho para quien la va a revisar. */
export const MOTIVOS: Record<MotivoDeRevision, string> = {
  tipo_anterior: 'Usó un tipo anterior a su fecha; el Banguat publicó el de ese día después.',
  tipo_distinto_del_vigente: 'Su tipo difiere del vigente hoy para su fecha; soporte lo corrigió.',
};

export const motivosDe = (operacion: Pick<OperacionPorRevisar, 'motivos'>): string[] =>
  operacion.motivos.map((motivo) => MOTIVOS[motivo]);

/** El resumen de arriba de la lista: cuántas hay y qué hacer con ellas. */
export function resumenDeLaLista(cantidad: number): string {
  if (cantidad === 0) return 'Ninguna operación necesita revisión en estas fechas.';
  const texto = cantidad === 1 ? '1 operación' : `${cantidad} operaciones`;
  return `${texto} con el tipo de cambio por revisar. Ábralas una por una: aquí no se corrige nada.`;
}

/**
 * La diferencia en quetzales con signo neutro: no es ganancia ni pérdida, porque su sentido depende de si la
 * operación es un activo o un pasivo («más» o «menos» quetzales que lo guardado).
 */
export function textoDeLaDiferencia(centavos: number, monto: (valor: number) => string): string {
  if (centavos === 0) return 'Sin diferencia en quetzales';
  const cifra = monto(Math.abs(centavos) / 100);
  return centavos > 0 ? `+${cifra} más en quetzales` : `−${cifra} menos en quetzales`;
}
