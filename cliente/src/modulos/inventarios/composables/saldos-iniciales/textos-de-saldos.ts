import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import {
  formatearCantidadDeInventario,
  formatearCostoUnitario,
  formatearFecha,
  formatearMonto,
} from '@/modulos/core/utilidades/formato';
import type { PantallaDeSaldos, SaldoInicial } from '../../servicios/saldos-iniciales.api';

/** Qué se puede hacer con la carga: el servidor dice si está cerrada; aquí solo se ordena lo que se le explica al usuario. */
export type EstadoDeLaCarga = 'sin_fecha' | 'cerrada' | 'sin_metodo' | 'abierta';

export function estadoDeLaCarga(pantalla: PantallaDeSaldos): EstadoDeLaCarga {
  if (!pantalla.fechaDeInicio) return 'sin_fecha';
  if (pantalla.cargaCerrada) return 'cerrada';
  return pantalla.metodo.elegido ? 'abierta' : 'sin_metodo';
}

/** Lo que muestra la tarjeta de un renglón. Sin costos (sin permiso) esas líneas no aparecen. */
export function detallesDeSaldo(saldo: SaldoInicial, conFechaDeCapa: boolean): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Cantidad', valor: formatearCantidadDeInventario(saldo.cantidad, saldo.unidadNombre) },
  ];
  if (saldo.unidadNombre !== saldo.unidadBaseNombre) {
    detalles.push({
      etiqueta: 'En unidad base',
      valor: formatearCantidadDeInventario(saldo.cantidadBase, saldo.unidadBaseNombre),
    });
  }
  if (saldo.loteCodigo) detalles.push({ etiqueta: 'Lote', valor: saldo.loteCodigo });
  if (saldo.loteVencimiento) detalles.push({ etiqueta: 'Vence', valor: formatearFecha(saldo.loteVencimiento) });
  if (saldo.costoTotal !== null) detalles.push({ etiqueta: 'Costo total', valor: formatearMonto(saldo.costoTotal) });
  if (saldo.costoUnitario !== null) {
    detalles.push({
      etiqueta: `Costo por ${saldo.unidadBaseNombre}`,
      valor: formatearCostoUnitario(saldo.costoUnitario),
    });
  }
  if (conFechaDeCapa) detalles.push({ etiqueta: 'Fecha de la capa', valor: formatearFecha(saldo.fechaDeCapa) });
  return detalles;
}

/** La frase que identifica un renglón en una confirmación. */
export function descripcionDeSaldo(saldo: SaldoInicial): string {
  const lote = saldo.loteCodigo ? `, lote ${saldo.loteCodigo}` : '';
  const cantidad = formatearCantidadDeInventario(saldo.cantidad, saldo.unidadNombre);
  return `${cantidad} de ${saldo.articuloNombre}${lote} en ${saldo.bodegaNombre}`;
}

/** Lo que se le dice a quien va a eliminar un renglón, con lo que va a pasar. */
export const mensajeDeEliminar = (saldo: SaldoInicial): string =>
  `Se quitará del saldo inicial: ${descripcionDeSaldo(saldo)}. Si ese artículo ya tuvo movimientos, su costo se vuelve a calcular desde el inicio.`;

/** Lo que se le dice a quien va a corregir un renglón. */
export const MENSAJE_DE_CORREGIR =
  'Se corregirá este renglón del saldo inicial. Si ese artículo ya tuvo movimientos, su costo se vuelve a calcular desde el inicio.';

/** El resumen de lo cargado, para el encabezado de la lista. */
export function resumenDeLaCarga(pantalla: PantallaDeSaldos): string {
  const { renglones, articulos } = pantalla.totales;
  const cuantos = `${renglones} ${renglones === 1 ? 'renglón' : 'renglones'} de ${articulos} ${articulos === 1 ? 'artículo' : 'artículos'}`;
  return pantalla.totales.valor === null ? cuantos : `${cuantos} por ${formatearMonto(pantalla.totales.valor)}`;
}

/** Lo que conviene saber antes de cargar, según lo que la empresa tiene activo. */
export function ayudasDeLaCarga(moduloActivo: (clave: string) => boolean): string[] {
  const ayudas: [modulo: string, texto: string][] = [
    [
      'libro-de-compras',
      'Si una factura anterior al inicio se va a registrar en el libro de compras, no la incluya también en los saldos iniciales.',
    ],
    ['contabilidad', 'Si esta mercadería la aportó el dueño, regístrela como aporte.'],
  ];
  return ayudas.filter(([modulo]) => moduloActivo(modulo)).map(([, texto]) => texto);
}
