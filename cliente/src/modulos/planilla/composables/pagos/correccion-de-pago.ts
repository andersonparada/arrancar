import { diaMuyAnterior } from './limite-de-entrega';
import type { ConstanciaDeEntrega, DatosDeCorreccionDePago, Pago } from '../../servicios/pagos.tipos';

/** Las respuestas a «¿El dinero sí se entregó?» al anular un pago hecho con lo guardado. */
export const RESPUESTAS_AL_ANULAR = [
  {
    clave: 'corregir',
    texto: 'Sí se entregó, pero anoté mal un dato',
    ayuda: 'La fecha, quién pagó o la firma o huella.',
  },
  { clave: 'otro_dinero', texto: 'Sí se pagó, pero no con este dinero', ayuda: 'Por el banco o con dinero propio.' },
  { clave: 'no_se_entrego', texto: 'No se entregó, o lo devolvieron todo', ayuda: 'Se anula con fecha de hoy.' },
  { clave: 'una_persona', texto: 'Solo una persona no recibió', ayuda: 'Se deshace solo su entrega.' },
] as const;

export type RespuestaAlAnular = (typeof RESPUESTAS_AL_ANULAR)[number]['clave'];

export const AVISO_DE_PAGAR_DE_NUEVO =
  'Después regístrelo de nuevo con la forma de pago correcta y el día en que se pagó.';

export interface PersonaPorCorregir {
  reciboId: string;
  nombre: string;
  constancia: ConstanciaDeEntrega | '';
}

export interface EdicionDeCorreccion {
  abierta: boolean;
  fechaDeEntrega: string;
  pagador: string;
  personas: PersonaPorCorregir[];
  motivo: string;
  /** El primer día de la planilla: con él se adelanta el rechazo o el aviso del día. */
  inicio: string;
}

export const correccionCerrada = (): EdicionDeCorreccion => ({
  abierta: false,
  fechaDeEntrega: '',
  pagador: '',
  personas: [],
  motivo: '',
  inicio: '',
});

/** Lo que dice hoy el pago, listo para cambiarlo. */
export const correccionDe = (pago: Pago): EdicionDeCorreccion => ({
  abierta: true,
  fechaDeEntrega: pago.fechaDeEntrega ?? pago.fecha,
  pagador: pago.pagador ?? '',
  personas: pago.recibos
    .filter((recibo) => recibo.vigente)
    .map(({ reciboId, nombreDelTrabajador, constancia }) => ({
      reciboId,
      nombre: nombreDelTrabajador,
      constancia: constancia ?? '',
    })),
  motivo: '',
  inicio: pago.inicioDeLaPlanilla ?? '',
});

export function problemasDeCorreccion(edicion: EdicionDeCorreccion, hoy: string): Record<string, string> {
  const { fechaDeEntrega, pagador, motivo } = edicion;
  const problemas: Record<string, string> = {};
  if (!fechaDeEntrega || fechaDeEntrega > hoy) {
    problemas.fechaDeEntrega = 'Escriba qué día se entregó el dinero: hoy o antes.';
  }
  const lejano = diaMuyAnterior(fechaDeEntrega, edicion.inicio);
  if (lejano) problemas.fechaDeEntrega = lejano;
  const quien = pagador.trim().length;
  if (quien < 3 || quien > 150) problemas.pagador = 'Escriba quién pagó (de 3 a 150 letras).';
  const largo = motivo.trim().length;
  if (largo < 10 || largo > 300) problemas.motivo = 'Cuente qué estaba mal, con 10 a 300 letras.';
  return problemas;
}

export const datosDeCorreccion = (edicion: EdicionDeCorreccion, clave: string): DatosDeCorreccionDePago => ({
  motivo: edicion.motivo.trim(),
  fechaDeEntrega: edicion.fechaDeEntrega,
  pagador: edicion.pagador.trim(),
  constancias: edicion.personas.flatMap(({ reciboId, constancia }) => (constancia ? [{ reciboId, constancia }] : [])),
  claveDeIdempotencia: clave,
});
