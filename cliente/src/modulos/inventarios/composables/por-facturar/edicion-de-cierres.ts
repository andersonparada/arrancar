import type {
  ClaseDeBaja,
  DatosDeBaja,
  DatosDeDevolucionSinFactura,
  EntradaPorFacturar,
  PendientePorFacturar,
} from '../../servicios/por-facturar.api';
import { esCantidad } from './edicion-de-me-llego';
import { aLaUnidadEscrita, fueConvertida } from './en-unidad-escrita';

/** Un artículo de la entrada del que todavía se puede devolver o marcar como «No se va a pagar». */
export interface RenglonPendiente {
  movimientoId: string;
  articuloNombre: string;
  unidadNombre: string;
  /** La unidad en que se anotó; nula es la base del artículo. */
  unidadId: string | null;
  /** Lo que queda, en esa unidad. */
  pendiente: string;
  /** Lo que escribe la persona. */
  cantidad: string;
}

type RenglonDeLaEntrada = EntradaPorFacturar['renglones'][number];

/** Lo pendiente en la unidad en que se anotó; sin conversión, en la base del artículo. */
function enSuUnidad(renglon: RenglonDeLaEntrada, saldo: PendientePorFacturar) {
  if (!fueConvertida(renglon) || !saldo.unidadEscritaId)
    return { unidadNombre: renglon.unidadBaseNombre, unidadId: null, pendiente: saldo.porFacturar };
  return {
    unidadNombre: renglon.unidadEscritaSimbolo ?? '',
    unidadId: saldo.unidadEscritaId,
    pendiente: aLaUnidadEscrita(saldo.porFacturar, renglon),
  };
}

function pendienteDe(entrada: EntradaPorFacturar, saldo: PendientePorFacturar): RenglonPendiente {
  const renglon = entrada.renglones.find((r) => r.movimientoId === saldo.movimientoId)!;
  return {
    movimientoId: saldo.movimientoId,
    articuloNombre: renglon.articuloNombre,
    ...enSuUnidad(renglon, saldo),
    cantidad: '',
  };
}

export const renglonesPendientes = (entrada: EntradaPorFacturar): RenglonPendiente[] =>
  entrada.porFacturar.filter((p) => Number(p.porFacturar) > 0).map((p) => pendienteDe(entrada, p));

type Errores = Record<string, string>;

/** Al menos una cantidad, y ninguna mayor que lo que queda. */
export function erroresDeCantidades(renglones: RenglonPendiente[]): Errores {
  const errores: Errores = {};
  const escritos = renglones.filter((r) => r.cantidad.trim());
  if (!escritos.length) errores.renglones = 'Escriba cuánto, en al menos un producto.';
  for (const r of escritos) {
    if (!esCantidad(r.cantidad)) errores[r.movimientoId] = 'Escriba un número mayor que cero.';
    else if (Number(r.cantidad) > Number(r.pendiente))
      errores[r.movimientoId] = `Solo quedan ${Number(r.pendiente)} ${r.unidadNombre} sin factura.`;
  }
  return errores;
}

const cantidades = (renglones: RenglonPendiente[]) =>
  renglones
    .filter((r) => r.cantidad.trim())
    .map((r) => ({ movimientoDeEntradaId: r.movimientoId, cantidad: r.cantidad.trim(), unidadId: r.unidadId }));

export interface EdicionDeDevolucion {
  fecha: string;
  motivo: string;
  seLaLlevo: string;
  renglones: RenglonPendiente[];
}

export function erroresDeDevolucion(edicion: EdicionDeDevolucion): Errores {
  const errores = erroresDeCantidades(edicion.renglones);
  if (!edicion.motivo.trim()) errores.motivo = 'Escriba por qué se devuelve.';
  if (!edicion.seLaLlevo.trim()) errores.seLaLlevo = 'Escriba quién se la llevó.';
  return errores;
}

export const datosDeDevolucion = (edicion: EdicionDeDevolucion, clave: string): DatosDeDevolucionSinFactura => ({
  fecha: edicion.fecha,
  motivo: edicion.motivo.trim(),
  seLaLlevo: edicion.seLaLlevo.trim(),
  claveDeIdempotencia: clave,
  renglones: cantidades(edicion.renglones),
});

export const OPCIONES_DE_BAJA: { valor: ClaseDeBaja; texto: string }[] = [
  { valor: 'bonificacion', texto: 'Me dieron de más por comprar (bonificación)' },
  { valor: 'deuda_perdonada', texto: 'Me perdonaron la deuda o ya no la cobran' },
  { valor: 'regalo', texto: 'Me lo regalaron, sin comprar nada' },
];

export interface EdicionDeBaja {
  fecha: string;
  claseDeBaja: ClaseDeBaja | null;
  motivo: string;
  soporte: string;
  renglones: RenglonPendiente[];
}

export function erroresDeBaja(edicion: EdicionDeBaja): Errores {
  const errores = erroresDeCantidades(edicion.renglones);
  if (!edicion.claseDeBaja) errores.claseDeBaja = 'Elija por qué no se va a pagar.';
  if (!edicion.motivo.trim()) errores.motivo = 'Explique qué pasó.';
  if (!edicion.soporte.trim()) errores.soporte = 'Escriba qué prueba tiene (mensaje, nota o recibo).';
  return errores;
}

export const datosDeBaja = (edicion: EdicionDeBaja, clave: string): DatosDeBaja => ({
  fecha: edicion.fecha,
  claseDeBaja: edicion.claseDeBaja!,
  motivo: edicion.motivo.trim(),
  soporte: edicion.soporte.trim(),
  claveDeIdempotencia: clave,
  renglones: cantidades(edicion.renglones),
});
