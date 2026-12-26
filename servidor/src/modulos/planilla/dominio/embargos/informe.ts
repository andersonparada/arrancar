/** La constancia de lo que se informó al juzgado (`docs/modulos/diseno-planilla.md` §43.3 d). */
import type { AsuntoDeInforme, MedioDeInforme } from './datos-de-autorizacion.js';
import { InformeInvalido } from './errores-de-informe.js';

export interface DatosDeInforme {
  planillaId: string | null;
  asunto: AsuntoDeInforme;
  fecha: string;
  medio: MedioDeInforme;
  acuse: string | null;
  notas: string | null;
}

const textoDe = (valor: string | null): string | null => valor?.trim() || null;

/** @throws InformeInvalido si la fecha es futura. */
export function informeValido(datos: DatosDeInforme, hoy: string): DatosDeInforme {
  if (datos.fecha > hoy) throw new InformeInvalido('La fecha del informe no puede ser futura.');
  return { ...datos, acuse: textoDe(datos.acuse), notas: textoDe(datos.notas) };
}

/** @throws InformeInvalido si no dice nada. */
export function acuseValido(acuse: string): string {
  const escrito = textoDe(acuse);
  if (escrito === null) throw new InformeInvalido('Escriba el acuse de recibo.');
  return escrito;
}

/** Sin acuse no hay cómo probar que el juzgado lo recibió: se avisa, sin bloquear. */
export const avisosDelInforme = ({ acuse, estado }: { acuse: string | null; estado: string }) =>
  acuse === null && estado === 'vigente'
    ? [{ codigo: 'informe_sin_acuse', detalle: 'Falta anotar el acuse de recibo del juzgado.' }]
    : [];
