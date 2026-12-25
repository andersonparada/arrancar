import type { Autorizacion, Resolucion } from '../../servicios/embargos.tipos';
import { avisoDeFirmeza } from './edicion-de-resolucion';
import { AVISO_AL_RETIRAR, TITULOS_DE_AUTORIZACION, efectoDeAutorizar } from './textos-de-autorizaciones';

export type Decision = 'autorizar' | 'rechazar' | 'retirar' | 'quitar';

interface Pregunta {
  titulo: string;
  mensaje: string;
  textoConfirmar: string;
  peligroso: boolean;
  exito: string;
}

const DE_LA_DECISION: Record<Decision, (solicitud: Autorizacion) => Pregunta> = {
  autorizar: (solicitud) => ({
    titulo: TITULOS_DE_AUTORIZACION[solicitud.tipo],
    mensaje: `Va a autorizar lo de ${solicitud.trabajadorNombre}, pedido por ${solicitud.solicitadaPorNombre}. ${efectoDeAutorizar(solicitud)}`,
    textoConfirmar: 'Autorizar',
    peligroso: false,
    exito: 'Autorizado.',
  }),
  rechazar: (solicitud) => ({
    titulo: 'Rechazar la solicitud',
    mensaje:
      solicitud.tipo === 'terminar'
        ? `La orden de ${solicitud.trabajadorNombre} sigue reteniendo. Si el juzgado ya la levantó, se le retendrá de más.`
        : `Todo queda como está para ${solicitud.trabajadorNombre}.`,
    textoConfirmar: 'Rechazar',
    peligroso: true,
    exito: 'Solicitud rechazada: no cambió nada.',
  }),
  retirar: ({ retirarDejaFrenado }) => ({
    titulo: 'Retirar la solicitud',
    mensaje: retirarDejaFrenado ? AVISO_AL_RETIRAR : 'Se retira lo que usted pidió; todo queda como está.',
    textoConfirmar: 'Retirar',
    peligroso: false,
    exito: 'Solicitud retirada.',
  }),
  quitar: () => ({
    titulo: 'Dejar sin efecto la devolución',
    mensaje: 'Se pide dejarla sin efecto. Sigue valiendo hasta que otra persona lo autorice.',
    textoConfirmar: 'Pedirlo',
    peligroso: false,
    exito: 'Quedó solicitado: la devolución sigue autorizada hasta que otra persona lo apruebe.',
  }),
};

/** Lo que se confirma antes de resolver y lo que se dice después; al autorizar avisa si no consta la firmeza. */
export function preguntaDe(decision: Decision, solicitud: Autorizacion, resolucion: Resolucion | null): Pregunta {
  const pregunta = DE_LA_DECISION[decision](solicitud);
  const aviso = decision === 'autorizar' ? avisoDeFirmeza(solicitud.tipo, resolucion) : null;
  return aviso ? { ...pregunta, mensaje: `${pregunta.mensaje} ${aviso}` } : pregunta;
}

/** La nota es opcional al autorizar o rechazar, pero si se escribe debe decir algo; al quitar es obligatoria. */
export function errorDeLaNota(decision: Decision, nota: string): string | null {
  const largo = nota.trim().length;
  if (decision === 'retirar' || (decision !== 'quitar' && largo === 0)) return null;
  return largo < 10 || largo > 300 ? 'Escriba de 10 a 300 letras.' : null;
}
