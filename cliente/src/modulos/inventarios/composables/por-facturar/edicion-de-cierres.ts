import type {
  ClaseDeBaja,
  DatosDeBaja,
  DatosDeDevolucionSinFactura,
  EntradaPorFacturar,
  PendientePorFacturar,
} from '../../servicios/por-facturar.api';
import { esCantidad } from './edicion-de-me-llego';
import { aLaUnidadEscrita, fueConvertida } from './en-unidad-escrita';

/** Una unidad en la que se puede escribir, con lo que queda dicho en ella. */
export interface UnidadPendiente {
  /** Vacío es la unidad base del artículo. */
  unidadId: string;
  unidadNombre: string;
  pendiente: string;
}

/** Un artículo de la entrada del que todavía se puede devolver o marcar como «No se va a pagar». */
export interface RenglonPendiente {
  movimientoId: string;
  articuloNombre: string;
  /** La unidad en que se anotó, si fue otra, y la base del artículo. */
  unidades: UnidadPendiente[];
  unidadId: string;
  /** Lo que escribe la persona. */
  cantidad: string;
}

type RenglonDeLaEntrada = EntradaPorFacturar['renglones'][number];

/** La unidad en que se anotó; no se ofrece si lo que queda es tan poco que en ella se ve como cero. */
function laAnotada(renglon: RenglonDeLaEntrada, saldo: PendientePorFacturar): UnidadPendiente[] {
  if (!fueConvertida(renglon) || !saldo.unidadEscritaId) return [];
  const pendiente = aLaUnidadEscrita(saldo.porFacturar, renglon);
  if (Number(pendiente) === 0) return [];
  return [{ unidadId: saldo.unidadEscritaId, unidadNombre: renglon.unidadEscritaSimbolo ?? '', pendiente }];
}

function pendienteDe(entrada: EntradaPorFacturar, saldo: PendientePorFacturar): RenglonPendiente {
  const renglon = entrada.renglones.find((r) => r.movimientoId === saldo.movimientoId)!;
  const base = { unidadId: '', unidadNombre: renglon.unidadBaseNombre, pendiente: saldo.porFacturar };
  const unidades = [...laAnotada(renglon, saldo), base];
  return {
    movimientoId: saldo.movimientoId,
    articuloNombre: renglon.articuloNombre,
    unidades,
    unidadId: unidades[0]!.unidadId,
    cantidad: '',
  };
}

export const renglonesPendientes = (entrada: EntradaPorFacturar): RenglonPendiente[] =>
  entrada.porFacturar.filter((p) => Number(p.porFacturar) > 0).map((p) => pendienteDe(entrada, p));

export const unidadElegida = (renglon: RenglonPendiente): UnidadPendiente =>
  renglon.unidades.find((u) => u.unidadId === renglon.unidadId)!;

/**
 * Lo que se envía de un renglón. Si se escribió todo lo que queda, va el pendiente exacto en la unidad base: convertir
 * de ida y vuelta lo que se ve redondeado puede pasarse o dejar un resto que ya no se puede cerrar.
 */
function pedidoDe(renglon: RenglonPendiente) {
  const elegida = unidadElegida(renglon);
  const todo = Number(renglon.cantidad) === Number(elegida.pendiente);
  const base = renglon.unidades.find((u) => u.unidadId === '')!;
  return {
    movimientoDeEntradaId: renglon.movimientoId,
    cantidad: todo ? base.pendiente : renglon.cantidad.trim(),
    unidadId: todo ? null : elegida.unidadId || null,
  };
}

type Errores = Record<string, string>;

/** Al menos una cantidad, y ninguna mayor que lo que queda. */
export function erroresDeCantidades(renglones: RenglonPendiente[]): Errores {
  const errores: Errores = {};
  const escritos = renglones.filter((r) => r.cantidad.trim());
  if (!escritos.length) errores.renglones = 'Escriba cuánto, en al menos un producto.';
  for (const r of escritos) {
    if (!esCantidad(r.cantidad)) errores[r.movimientoId] = 'Escriba un número mayor que cero.';
    else {
      const { pendiente, unidadNombre } = unidadElegida(r);
      if (Number(r.cantidad) > Number(pendiente))
        errores[r.movimientoId] = `Solo quedan ${Number(pendiente)} ${unidadNombre} sin factura.`;
    }
  }
  return errores;
}

const cantidades = (renglones: RenglonPendiente[]) => renglones.filter((r) => r.cantidad.trim()).map(pedidoDe);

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
