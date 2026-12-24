import type { AnticipoDe, SolicitudDeSaldoInicial } from '../../servicios/tipos-de-saldos-iniciales';

/** Lo que se pregunta de un saldo a favor: si es un anticipo y, si es de un servicio, sus datos. */
export interface CamposDeAnticipoInicial {
  /** `null`: todavía no se ha respondido (no hay respuesta marcada de antemano). */
  anticipoDe: AnticipoDe | null;
  fechaPactadaDePrestacion: string;
  autorizacionDelAnticipo: string;
  serieDelAnticipo: string;
  numeroDelAnticipo: string;
}

export const anticipoInicialVacio = (): CamposDeAnticipoInicial => ({
  anticipoDe: null,
  fechaPactadaDePrestacion: '',
  autorizacionDelAnticipo: '',
  serieDelAnticipo: '',
  numeroDelAnticipo: '',
});

export const OPCIONES_DE_ANTICIPO: { valor: AnticipoDe | null; texto: string }[] = [
  { valor: null, texto: 'Elija una respuesta' },
  { valor: 'ninguno', texto: 'No es un anticipo' },
  { valor: 'bien', texto: 'Sí, por un bien' },
  { valor: 'servicio', texto: 'Sí, por un servicio' },
];

export const AYUDA_DE_ANTICIPO_INICIAL = [
  'No cargue aquí un anticipo que ya facturó: esa factura ya está pagada.',
  'Si es el anticipo de un pedido que falta entregar, tome el pedido al crédito y sin anticipo, y al entregarlo aplíquele este saldo.',
];

const CAMPOS_DEL_SERVICIO = [
  'fechaPactadaDePrestacion',
  'autorizacionDelAnticipo',
  'serieDelAnticipo',
  'numeroDelAnticipo',
] as const;

type AnticipoGuardado = { [campo in keyof CamposDeAnticipoInicial]: string | null };

/** Al corregir: «ninguno» es la naturaleza sin guardar (también la que quedó sin decir al importar), así que se vuelve a pedir. */
export function camposDeAnticipoInicial(saldo: AnticipoGuardado): CamposDeAnticipoInicial {
  const escritos = Object.fromEntries(CAMPOS_DEL_SERVICIO.map((campo) => [campo, saldo[campo] ?? '']));
  const anticipoDe = saldo.anticipoDe === 'ninguno' ? null : (saldo.anticipoDe as AnticipoDe | null);
  return { ...anticipoInicialVacio(), ...escritos, anticipoDe };
}

/** Lo que se envía: los datos del servicio solo si el anticipo es de un servicio. */
export function datosDeAnticipoInicial(edicion: CamposDeAnticipoInicial): Partial<SolicitudDeSaldoInicial> {
  const { anticipoDe } = edicion;
  if (anticipoDe === null) return {};
  if (anticipoDe !== 'servicio') return { anticipoDe };
  const escritos = CAMPOS_DEL_SERVICIO.filter((campo) => edicion[campo].trim());
  return { anticipoDe, ...Object.fromEntries(escritos.map((campo) => [campo, edicion[campo].trim()])) };
}

export function erroresDeAnticipoInicial(edicion: CamposDeAnticipoInicial): Record<string, string> {
  if (edicion.anticipoDe === null) return { anticipoDe: 'Diga si es un anticipo.' };
  if (edicion.anticipoDe === 'servicio' && !edicion.fechaPactadaDePrestacion) {
    return { fechaPactadaDePrestacion: 'Escriba la fecha en que se pactó prestar el servicio.' };
  }
  return {};
}
