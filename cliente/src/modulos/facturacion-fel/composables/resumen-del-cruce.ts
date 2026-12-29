import type { CruceConLaSat } from '../servicios/solicitudes.api';

const contadas = (cuantas: number, una: string, varias: string) => `${cuantas} ${cuantas === 1 ? una : varias}`;

export function resumenDelCruce({ aceptadas, porRevisar }: CruceConLaSat): string {
  if (!aceptadas && !porRevisar.length) {
    return 'Sin novedades. Si faltan, suba primero a la bandeja de la SAT el archivo más reciente.';
  }
  const partes = [contadas(aceptadas, 'aceptada', 'aceptadas')];
  if (porRevisar.length) partes.push(contadas(porRevisar.length, 'por revisar', 'por revisar'));
  return `Cruce con la SAT: ${partes.join(' y ')}.`;
}
