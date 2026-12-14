import { esFechaValida } from './datos-de-ciclo.js';
import { AplicacionInvalida, FechaDeAplicacionInvalida } from './errores-de-aplicaciones.js';

/** El máximo de renglones (insumos) de una aplicación. */
export const MAXIMO_DE_RENGLONES = 50;

/** Un insumo que salió de la bodega, con lo que respondió Inventarios. */
export interface RenglonDeAplicacionDatos {
  articuloId: string;
  loteId: string | null;
  /** En la unidad base del artículo, con cuatro decimales. */
  cantidad: string;
  /** Lo que se escribió, en la unidad escrita. */
  cantidadOriginal: string;
  unidadOriginalId: string | null;
  movimientoId: string;
  costoCentavos: number;
  /** Informativa; nula si no se escribió el área tratada. */
  dosisPorHectarea: string | null;
  /** Copia de los días de carencia del insumo al aplicar. */
  diasDeCarencia: number | null;
}

/** Lo que se sabe de una aplicación al registrarla: dónde, cuándo, quién y qué insumos. */
export interface DatosDeAplicacion {
  cicloId: string;
  localidadId: string;
  laborId: string | null;
  parcelaId: string | null;
  fecha: string;
  bodegaId: string;
  documentoDeInventarioId: string;
  rubroId: string;
  aplicador: string | null;
  responsableTecnico: string | null;
  /** Centésimas de m². */
  areaTratadaCentesimas: number | null;
  observaciones: string | null;
  renglones: RenglonDeAplicacionDatos[];
}

/**
 * La fecha de la aplicación existe, no es futura y no es anterior a la fecha de inicio de la empresa (el saldo
 * inicial ya cubre ese periodo).
 * @throws FechaDeAplicacionInvalida si no cumple.
 */
export function exigirFechaDeAplicacion(fecha: string, limites: { hoy: string; inicio: string | null }): void {
  if (!esFechaValida(fecha)) throw new FechaDeAplicacionInvalida('La fecha de la aplicación no es válida.');
  if (fecha > limites.hoy) throw new FechaDeAplicacionInvalida('La aplicación no puede tener fecha futura.');
  if (limites.inicio !== null && fecha < limites.inicio)
    throw new FechaDeAplicacionInvalida(
      `La aplicación no puede ser anterior a la fecha de inicio de la empresa (${limites.inicio}).`,
    );
}

/**
 * Lo que se pide de la bodega se revisa antes de pedirlo: al menos un insumo, no más del máximo y cada cantidad mayor
 * que cero.
 * @throws AplicacionInvalida si no cumple.
 */
export function exigirInsumosPedidos(pedidos: ReadonlyArray<{ cantidad: string }>): void {
  if (pedidos.length === 0) throw new AplicacionInvalida('Escriba al menos un insumo.');
  if (pedidos.length > MAXIMO_DE_RENGLONES)
    throw new AplicacionInvalida(`Una aplicación lleva hasta ${MAXIMO_DE_RENGLONES} insumos.`);
  if (pedidos.some((pedido) => !(Number(pedido.cantidad) > 0)))
    throw new AplicacionInvalida('Cada insumo lleva una cantidad mayor que cero.');
}

function exigirTexto(texto: string | null, campo: string): void {
  if (texto !== null && (texto.length < 1 || texto.length > 120))
    throw new AplicacionInvalida(`"${campo}" lleva de 1 a 120 caracteres.`);
}

function exigirRenglon(renglon: RenglonDeAplicacionDatos): void {
  if (renglon.costoCentavos < 0) throw new AplicacionInvalida('El costo de un insumo no puede ser negativo.');
}

/** @throws AplicacionInvalida si los datos no cumplen las reglas de §5.10. */
export function exigirAplicacionValida(datos: DatosDeAplicacion): void {
  exigirInsumosPedidos(datos.renglones);
  datos.renglones.forEach(exigirRenglon);
  exigirTexto(datos.aplicador, 'Aplicador');
  exigirTexto(datos.responsableTecnico, 'Responsable técnico');
  if (datos.areaTratadaCentesimas !== null && datos.areaTratadaCentesimas <= 0)
    throw new AplicacionInvalida('El área tratada debe ser mayor que cero.');
  if (datos.observaciones !== null && (datos.observaciones.length < 1 || datos.observaciones.length > 300))
    throw new AplicacionInvalida('Las observaciones llevan de 1 a 300 caracteres.');
}
