import type {
  ClaseDeBaja,
  DatosDeBaja,
  DatosDeDevolucionSinFactura,
  EntradaPorFacturar,
} from '../../servicios/por-facturar.api';
import { esCantidad } from './edicion-de-me-llego';

/** Un artículo de la entrada del que todavía se puede devolver o dar de baja algo. */
export interface RenglonPendiente {
  movimientoId: string;
  articuloNombre: string;
  unidadNombre: string;
  pendiente: string;
  /** Lo que escribe la persona. */
  cantidad: string;
}

export function renglonesPendientes(entrada: EntradaPorFacturar): RenglonPendiente[] {
  return entrada.porFacturar
    .filter((p) => Number(p.porFacturar) > 0)
    .map((p) => {
      const renglon = entrada.renglones.find((r) => r.movimientoId === p.movimientoId);
      return {
        movimientoId: p.movimientoId,
        articuloNombre: renglon?.articuloNombre ?? '',
        unidadNombre: renglon?.unidadBaseNombre ?? '',
        pendiente: p.porFacturar,
        cantidad: '',
      };
    });
}

type Errores = Record<string, string>;

/** Al menos una cantidad, y ninguna mayor que lo que queda. */
export function erroresDeCantidades(renglones: RenglonPendiente[]): Errores {
  const errores: Errores = {};
  const escritos = renglones.filter((r) => r.cantidad.trim());
  if (!escritos.length) errores.renglones = 'Escriba cuánto, en al menos un producto.';
  for (const r of escritos) {
    if (!esCantidad(r.cantidad)) errores[r.movimientoId] = 'Escriba un número mayor que cero.';
    else if (Number(r.cantidad) > Number(r.pendiente))
      errores[r.movimientoId] = `Solo quedan ${Number(r.pendiente)} sin factura.`;
  }
  return errores;
}

const cantidades = (renglones: RenglonPendiente[]) =>
  renglones
    .filter((r) => r.cantidad.trim())
    .map((r) => ({ movimientoDeEntradaId: r.movimientoId, cantidad: r.cantidad.trim() }));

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
  { valor: 'bonificacion', texto: 'Bonificación de una compra (baja el costo)' },
  { valor: 'deuda_perdonada', texto: 'Me perdonaron la deuda o ya no la cobran' },
  { valor: 'regalo', texto: 'Regalo sin compra' },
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
  if (!edicion.claseDeBaja) errores.claseDeBaja = 'Elija por qué no habrá factura.';
  if (!edicion.motivo.trim()) errores.motivo = 'Explique qué pasó.';
  if (!edicion.soporte.trim()) errores.soporte = 'Escriba con qué se comprueba (nota, mensaje, recibo).';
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
