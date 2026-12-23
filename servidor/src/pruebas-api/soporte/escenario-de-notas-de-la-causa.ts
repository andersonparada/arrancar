/** Las notas de crédito marcadas que la bandeja muestra aunque su factura no tenga entradas (INV-5d). */
import { expect } from 'vitest';
import { consultar, documentoDePrueba, RUTA_DOCUMENTOS } from './escenario-de-documentos.js';
import { lineaDeInventario, registrarDocumento, type EscenarioDeRecepciones } from './escenario-de-recepciones.js';

let consecutivo = 0;

/** La nota marcada (Q112.00 con IVA: Q100.00 de costo) de una factura del sistema anterior; devuelve su línea. */
export async function notaDelSistemaAnterior(e: EscenarioDeRecepciones, fechaDeLaFactura: string): Promise<string> {
  consecutivo += 1;
  const facturaAnterior = {
    ...{ tipo: 'factura', serie: 'B', numero: `F${consecutivo}`, fechaEmision: fechaDeLaFactura },
    ...{ total: '1120.00', iva: '120.00', motivoSinCredito: null },
  };
  const cuerpo = documentoDePrueba(e, {
    ...{ tipo: 'nota_de_credito', serie: 'N', facturaAnterior },
    lineas: [lineaDeInventario(e, '112.00')],
  });
  const respuesta = await e.cuenta.propietario.post(RUTA_DOCUMENTOS, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  const [linea] = await consultar<{ id: string }>(
    'select id from libro_de_compras.lineas_de_documento where documento_id = $1',
    [respuesta.cuerpo.documento.id],
  );
  return linea!.id;
}

/** La nota marcada de una factura del libro, por Q112.00 salvo que se diga otro total. */
export const notaMarcada = (e: EscenarioDeRecepciones, facturaId: string, total = '112.00') =>
  registrarDocumento(e, {
    ...{ tipo: 'nota_de_credito', serie: 'N', documentoAfectadoId: facturaId },
    lineas: [lineaDeInventario(e, total)],
  });
