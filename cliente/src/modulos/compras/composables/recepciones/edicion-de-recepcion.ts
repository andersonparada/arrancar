import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { DatosDeRecepcion, LineaPorRecibir, PorRecibir } from '../../servicios/recepciones.api';

/** El valor de «lote» cuando se va a escribir uno. */
export const LOTE_NUEVO = 'nuevo';

export interface RenglonRecibido {
  lineaId: string;
  cantidad: string;
  cantidadRechazada: string;
  loteId: string;
  codigoDeLote: string;
  vencimiento: string;
}

export interface FormularioDeRecepcion {
  fecha: string;
  bodegaId: string;
  recibio: string;
  numeroDeVale: string;
  observaciones: string;
  renglones: RenglonRecibido[];
}

/** Las cantidades van vacías: se escribe lo que se contó, no lo que se esperaba. */
export const recepcionNueva = (hoy: string, porRecibir: PorRecibir): FormularioDeRecepcion => ({
  fecha: hoy,
  bodegaId: porRecibir.bodegas.length === 1 ? porRecibir.bodegas[0]!.id : '',
  ...{ recibio: '', numeroDeVale: '', observaciones: '' },
  renglones: porRecibir.lineas.map((linea) => ({
    lineaId: linea.lineaId,
    ...{ cantidad: '', cantidadRechazada: '', codigoDeLote: '', vencimiento: '' },
    loteId: linea.manejaLotes && !linea.lotes.length ? LOTE_NUEVO : '',
  })),
});

const sinDecimalesDeSobra = (valor: string): string => String(Number(valor));

/** «Llegó todo»: pone en cada cosa lo que faltaba. */
export const conTodoLoPendiente = (formulario: FormularioDeRecepcion, lineas: LineaPorRecibir[]) => ({
  ...formulario,
  renglones: formulario.renglones.map((renglon) => {
    const pendiente = lineas.find((linea) => linea.lineaId === renglon.lineaId)?.pendiente ?? '0';
    return { ...renglon, cantidad: Number(pendiente) > 0 ? sinDecimalesDeSobra(pendiente) : '' };
  }),
});

const anotados = (formulario: FormularioDeRecepcion) =>
  formulario.renglones.filter((renglon) => Number(renglon.cantidad) > 0);

/** Lo que llegó de más, con el nombre de cada cosa. Se puede recibir, pero se pregunta antes. */
export function deMas(formulario: FormularioDeRecepcion, lineas: LineaPorRecibir[]): string[] {
  return anotados(formulario).flatMap((renglon) => {
    const linea = lineas.find((l) => l.lineaId === renglon.lineaId);
    return linea && Number(renglon.cantidad) > Number(linea.pendiente) ? [linea.descripcion] : [];
  });
}

export function faltantesDeRecepcion(f: FormularioDeRecepcion, lineas: LineaPorRecibir[]): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!anotados(f).length) errores.lineas = 'Escriba cuánto llegó de al menos una cosa.';
  for (const renglon of anotados(f)) {
    const linea = lineas.find((l) => l.lineaId === renglon.lineaId);
    if (linea?.entraABodega && !f.bodegaId) errores.bodegaId = 'Elija a qué bodega entra.';
    if (renglon.loteId === LOTE_NUEVO && !renglon.codigoDeLote.trim())
      errores[`lote.${renglon.lineaId}`] = 'Escriba el lote.';
  }
  return errores;
}

const lineaAnotada = (renglon: RenglonRecibido) => ({
  lineaDeOrdenId: renglon.lineaId,
  cantidad: renglon.cantidad.trim(),
  cantidadRechazada: textoONulo(renglon.cantidadRechazada) ?? '0',
  loteId: renglon.loteId && renglon.loteId !== LOTE_NUEVO ? renglon.loteId : null,
  loteNuevo:
    renglon.loteId === LOTE_NUEVO
      ? {
          codigo: renglon.codigoDeLote.trim(),
          fechaDeVencimiento: renglon.vencimiento || null,
          fechaDeFabricacion: null,
        }
      : null,
});

export function datosDeRecepcion(
  formulario: FormularioDeRecepcion,
  { revision, claveDeIdempotencia }: { revision: number; claveDeIdempotencia: string },
): DatosDeRecepcion {
  const { fecha, bodegaId, recibio, numeroDeVale, observaciones } = formulario;
  return {
    revision,
    claveDeIdempotencia,
    fecha,
    bodegaId: bodegaId || null,
    recibio: textoONulo(recibio),
    numeroDeVale: textoONulo(numeroDeVale),
    observaciones: textoONulo(observaciones),
    lineas: anotados(formulario).map(lineaAnotada),
  };
}
