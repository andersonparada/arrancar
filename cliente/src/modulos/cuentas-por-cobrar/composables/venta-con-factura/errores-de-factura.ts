/** Lógica pura: dónde se muestra cada error con el que el servidor rechaza la venta con factura. */
import type { ErrorCampo } from '@/modulos/core/servicios/cliente-http';

export interface ErroresDeFactura {
  /** Por campo de la factura (`autorizacion`, `serie`…). */
  datos: Record<string, string>;
  /** Por la clave del renglón y luego por su campo (`cantidad`, `descuento.valor`…). */
  lineas: Record<number, Record<string, string>>;
  /** Todo junto, con el nombre de cada campo: también lo que no tiene casilla donde marcarse. */
  resumen: string;
}

const NOMBRES: Record<string, string> = {
  tipoDte: 'Tipo de factura',
  serie: 'Serie',
  numero: 'Número',
  autorizacion: 'Autorización',
  fechaDeEmision: 'Fecha de emisión',
  total: 'Total de la factura',
  localidadId: 'Localidad',
  clienteId: 'Cliente',
  productoId: 'producto',
  loteId: 'lote',
  cantidad: 'cantidad',
  precioUnitario: 'precio',
  descuento: 'descuento',
};

/** `lineas.0.descuento.valor` → `Renglón 1, descuento`. */
function nombreDe(campo: string): string | null {
  const [lista, indice, propio = ''] = campo.split('.');
  if (indice === undefined) return NOMBRES[campo] ?? null;
  const fila = Number(indice) + 1;
  if (lista === 'pagos') return `Pago ${fila}`;
  return lista === 'lineas' ? `Renglón ${fila}, ${NOMBRES[propio] ?? propio}` : null;
}

/** Reparte los errores; `claves` son las de los renglones en el orden en que se mandaron. */
export function repartirErrores(campos: readonly ErrorCampo[], claves: readonly number[]): ErroresDeFactura {
  const errores: ErroresDeFactura = { datos: {}, lineas: {}, resumen: '' };
  const frases = campos.map(({ campo, mensaje }) => {
    const [lista, indice, ...propio] = campo.split('.');
    const clave = lista === 'lineas' ? claves[Number(indice)] : undefined;
    if (clave !== undefined) (errores.lineas[clave] ??= {})[propio.join('.')] = mensaje;
    else errores.datos[campo] = mensaje;
    const nombre = nombreDe(campo);
    return nombre ? `${nombre}: ${mensaje}` : mensaje;
  });
  errores.resumen = frases.join(' · ');
  return errores;
}
