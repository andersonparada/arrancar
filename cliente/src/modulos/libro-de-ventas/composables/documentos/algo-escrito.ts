import type { EdicionDeDocumento } from './edicion-de-documento';

const lleno = (valor: unknown): boolean => String(valor ?? '').trim() !== '';

/**
 * ¿Hay algo que el usuario haya escrito o elegido y se perdería al salir? La fecha, la moneda y lo demás que el
 * formulario pone solo no cuentan: con el formulario vacío no se pregunta nada.
 */
export function hayAlgoEscrito(edicion: EdicionDeDocumento): boolean {
  const delEncabezado = [
    edicion.clienteId,
    edicion.documentoAfectadoId,
    edicion.nombreReceptor,
    edicion.nitReceptor,
    edicion.numero,
    edicion.serie,
    edicion.autorizacionFel,
    edicion.observaciones,
  ];
  const deLasLineas = edicion.lineas.flatMap((linea) => [linea.descripcion, linea.conceptoDeIngresoId, linea.total]);
  return [...delEncabezado, ...deLasLineas].some(lleno);
}
