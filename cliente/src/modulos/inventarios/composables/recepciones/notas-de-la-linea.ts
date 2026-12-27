import type { LineaPorRecibir } from '../../servicios/recepciones.api';
import type { OpcionesDeLaLinea } from '../../servicios/restos.api';
import { esNotaDeCredito } from './agrupar-lineas';
import type { CoberturaDeNota } from './textos-de-resto';

const FACTURA_ANTERIOR =
  'Si la mercadería ya está en el saldo inicial, descarte esta línea. Si no, recíbala aquí y no la cargue también allá. Si solo una parte está en el saldo inicial, reciba aquí lo que llegó después y descarte el resto con «Ya está en los saldos iniciales».';
const NOTA_ANTERIOR =
  'Si el saldo inicial ya trae rebajada esta nota, descártela. Si no, devuelva la mercadería o rebaje el costo aquí.';
const NOTA_SIN_ENTRADAS =
  'La factura de esta nota no tiene mercadería recibida aquí: la nota no se puede aplicar al inventario, solo descartar.';
const NOTA_SIN_ENTRADAS_ANTERIOR =
  'Elija la misma causa que en su factura. Si el saldo inicial no la traía rebajada, corríjalo primero.';
const NOTA_SIN_ENTRADAS_POSTERIOR =
  'Si devolvió mercadería, sáquela con una salida por consumo con el mismo concepto; no la registre como faltante.';
const NOTA_DE_LO_QUE_FALTA =
  'La factura de esta nota todavía no tiene mercadería recibida aquí. Si la nota es de lo que nunca llegó, use «Aplicar la nota»; si es una rebaja de precio, reciba primero la mercadería.';
const NOTA_DE_FLETE =
  'Esta nota rebaja un flete u otro costo adicional que ya se repartió. Por ahora no se puede restar de la mercadería: al descartarla, rebaja el gasto. Avise a su contador.';
const RECIBALA_PRIMERO = 'Si la nota es de la mercadería que falta recibir, recíbala primero.';

/** Algo ya se recibió, se aplicó o se descartó de la línea: lo que queda es un resto. */
export const esResto = (linea: LineaPorRecibir): boolean => Number(linea.recibido) > 0 || Number(linea.descartado) > 0;

/** «Aplicar la nota» tiene algo que ofrecer: hay mercadería recibida de su factura, o algo de ella por recibir. */
export const notaSeAplica = (linea: LineaPorRecibir): boolean =>
  esNotaDeCredito(linea) && (linea.facturaConEntradas === true || linea.facturaPorRecibir === true);

/** Las respuestas a «¿Qué cubre la nota?» según lo que el servidor permite y lo que la persona puede hacer. */
export function coberturasDeLaNota(
  { compensables, conEntradas }: OpcionesDeLaLinea,
  puede: (permiso: string) => boolean,
): CoberturaDeNota[] {
  const descarta = puede('inventarios.recepciones.descartar');
  const aplica = puede('inventarios.recepciones.crear') && conEntradas;
  return [
    ...(descarta && compensables.length ? (['nunca_llego'] as const) : []),
    ...(aplica ? (['devolvi', 'bajo_precio'] as const) : []),
    ...(descarta ? (['no_es_mercaderia'] as const) : []),
  ];
}

function notasSinEntradas(linea: LineaPorRecibir): string[] {
  if (linea.facturaConRepartos) return [NOTA_DE_FLETE, ...(linea.facturaPorRecibir ? [RECIBALA_PRIMERO] : [])];
  if (linea.facturaPorRecibir) return [NOTA_DE_LO_QUE_FALTA];
  const sigue = linea.anteriorALaFechaDeInicio ? NOTA_SIN_ENTRADAS_ANTERIOR : NOTA_SIN_ENTRADAS_POSTERIOR;
  return [`${NOTA_SIN_ENTRADAS} ${sigue}`];
}

/** Lo que la tarjeta de la bandeja le explica a quien va a decidir qué hacer con la línea. */
export function notasDeLaLinea(linea: LineaPorRecibir): string[] {
  if (esNotaDeCredito(linea) && linea.facturaConEntradas !== true) return notasSinEntradas(linea);
  if (!linea.anteriorALaFechaDeInicio) return [];
  return [esNotaDeCredito(linea) ? NOTA_ANTERIOR : FACTURA_ANTERIOR];
}

/** Con algo ya aplicado solo se descarta el resto; en una nota sin marca de inventario se aclara por qué. */
export function textoDelBotonDeDescarte(linea: LineaPorRecibir): string {
  if (esResto(linea)) return 'Descartar el resto';
  return esNotaDeCredito(linea) && !linea.esInventario ? 'No es mercadería: descartar' : 'Descartar';
}
