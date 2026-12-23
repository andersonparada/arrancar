/** Qué pasó con la mercadería de una venta anulada, para su ficha. */
import type { DocumentoDeInventarioDeVenta, Venta } from '../servicios/ventas.api';
import { CAUSAS_CONCRETAS } from './mercaderia-de-anulacion';

const DESTINOS: Record<NonNullable<Venta['destinoDeLaMercaderia']>, string> = {
  volvio: 'Volvió a la existencia',
  error_de_registro: 'Nunca salió: fue un error al registrar la venta',
  merma: 'No volvió: merma',
  salida_especial: 'No volvió: salida especial',
};

/** `null` si la venta no dice qué pasó (vigente o anulada sin mercadería). */
export function textoDelDestino(venta: Pick<Venta, 'destinoDeLaMercaderia' | 'causaDelDestino'>): string | null {
  const { destinoDeLaMercaderia: destino, causaDelDestino } = venta;
  if (!destino) return null;
  const opciones = destino === 'volvio' ? [] : CAUSAS_CONCRETAS[destino];
  const causa = opciones.find((opcion) => opcion.valor === causaDelDestino);
  return causa ? `${DESTINOS[destino]}. ${causa.texto}` : DESTINOS[destino];
}

/** El nombre del documento que reemplazó la salida, su pantalla y el permiso para verla. */
export function enlaceDelDocumento(documento: DocumentoDeInventarioDeVenta) {
  const anulado = documento.estado === 'anulado' ? ' (anulado)' : '';
  if (documento.clase === 'ajuste' && documento.ajusteId)
    return {
      texto: `Ajuste n.º ${documento.numero} de Inventarios${anulado}`,
      permiso: 'inventarios.ajustes.ver',
      ruta: { name: 'inventarios.ajustes.ficha', params: { ajusteId: documento.ajusteId } },
    };
  return {
    texto: `Salida especial n.º ${documento.numero} de Inventarios${anulado}`,
    permiso: 'inventarios.existencias.ver',
    ruta: { name: 'inventarios.movimientos.ficha', params: { documentoId: documento.documentoId } },
  };
}

/** Lo que se anota junto al documento: si se anuló después ya no pide factura. */
export function notaDelDocumento({ estado, requiereFactura }: DocumentoDeInventarioDeVenta): string | null {
  if (estado === 'anulado') return 'Se anuló después en Inventarios';
  return requiereFactura ? 'Requiere factura' : null;
}
