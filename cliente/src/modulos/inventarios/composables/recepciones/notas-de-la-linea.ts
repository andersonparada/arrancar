import type { LineaPorRecibir } from '../../servicios/recepciones.api';
import { esNotaDeCredito } from './agrupar-lineas';

const FACTURA_ANTERIOR =
  'Si la mercadería ya está en el saldo inicial, descarte esta línea. Si no, recíbala aquí y no la cargue también allá. Si solo una parte está en el saldo inicial, quítela de allá y reciba aquí la línea completa.';
const NOTA_ANTERIOR =
  'Si el saldo inicial ya trae rebajada esta nota, descártela. Si no, devuelva la mercadería o rebaje el costo aquí.';
const NOTA_SIN_ENTRADAS =
  'La factura de esta nota no tiene mercadería recibida aquí: la nota no se puede aplicar al inventario, solo descartar.';
const NOTA_SIN_ENTRADAS_ANTERIOR =
  'Elija la misma causa que en su factura. Si el saldo inicial no la traía rebajada, corríjalo primero.';
const NOTA_SIN_ENTRADAS_POSTERIOR =
  'Si devolvió mercadería, sáquela con una salida por consumo con el mismo concepto; no la registre como faltante.';
const NOTA_DE_FLETE =
  'Esta nota rebaja un flete u otro costo adicional que ya se repartió. Por ahora no se puede restar de la mercadería: al descartarla, rebaja el gasto. Avise a su contador.';
const RECIBALA_PRIMERO = 'Si la nota es de la mercadería que falta recibir, recíbala primero.';

/** Una nota solo se devuelve o se rebaja si su factura tiene mercadería recibida aquí. */
export const notaSeAplica = (linea: LineaPorRecibir): boolean =>
  esNotaDeCredito(linea) && linea.facturaConEntradas === true;

function notasSinEntradas(linea: LineaPorRecibir): string[] {
  if (linea.facturaConRepartos) return [NOTA_DE_FLETE, ...(linea.facturaPorRecibir ? [RECIBALA_PRIMERO] : [])];
  const sigue = linea.anteriorALaFechaDeInicio ? NOTA_SIN_ENTRADAS_ANTERIOR : NOTA_SIN_ENTRADAS_POSTERIOR;
  return [`${NOTA_SIN_ENTRADAS} ${sigue}`];
}

/** Lo que la tarjeta de la bandeja le explica a quien va a decidir qué hacer con la línea. */
export function notasDeLaLinea(linea: LineaPorRecibir): string[] {
  if (esNotaDeCredito(linea) && !notaSeAplica(linea)) return notasSinEntradas(linea);
  if (!linea.anteriorALaFechaDeInicio) return [];
  return [esNotaDeCredito(linea) ? NOTA_ANTERIOR : FACTURA_ANTERIOR];
}

/** En una nota sin marca de inventario se aclara por qué se descarta. */
export const textoDelBotonDeDescarte = (linea: LineaPorRecibir): string =>
  esNotaDeCredito(linea) && !linea.esInventario ? 'No es mercadería: descartar' : 'Descartar';
