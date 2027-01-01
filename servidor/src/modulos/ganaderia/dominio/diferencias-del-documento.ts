/** En qué no coincide el documento ligado con la venta de ganado: se avisa, no se impide. */
export interface CompradorYMonto {
  clienteId: string | null;
  cliente: string;
  /** Nulo si no se anotó o si quien mira no ve los montos: así no se compara. */
  totalCentavos: number | null;
  moneda: string | null;
}

const limpio = (nombre: string) => nombre.trim().replace(/\s+/g, ' ').toLocaleLowerCase('es');

/** Con las dos fichas de cliente manda el registro; sin alguna, el nombre escrito. */
function esOtroComprador(venta: CompradorYMonto, documento: CompradorYMonto): boolean {
  if (venta.clienteId && documento.clienteId) return venta.clienteId !== documento.clienteId;
  return limpio(venta.cliente) !== limpio(documento.cliente);
}

function esOtroMonto(venta: CompradorYMonto, documento: CompradorYMonto): boolean {
  if (venta.totalCentavos === null || documento.totalCentavos === null) return false;
  return venta.totalCentavos !== documento.totalCentavos || venta.moneda !== documento.moneda;
}

export const diferenciasDelDocumento = (venta: CompradorYMonto, documento: CompradorYMonto) => ({
  otroComprador: esOtroComprador(venta, documento),
  otroMonto: esOtroMonto(venta, documento),
});
