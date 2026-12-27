import type { LineaPorRecibir } from '../../servicios/recepciones.api';
import type { OpcionesDeLaLinea } from '../../servicios/restos.api';
import { esNotaDeCredito } from './agrupar-lineas';
import type { CoberturaDeNota } from './textos-de-resto';

const FACTURA_ANTERIOR =
  'Si la mercadería ya está en el saldo inicial, descarte esta línea. Si no, recíbala aquí y no la cargue también allá. Si solo una parte está en el saldo inicial, reciba aquí lo que llegó después y descarte el resto con «Ya está en los saldos iniciales».';
const NOTA_ANTERIOR = 'Si el saldo inicial ya trae rebajada esta nota, descártela. Si no, use «Aplicar la nota».';
const NOTA_SIN_ENTRADAS =
  'La factura de esta nota no tiene mercadería recibida aquí: la nota no se puede aplicar al inventario, solo descartar.';
const NOTA_SIN_ENTRADAS_ANTERIOR =
  'Si su mercadería está en el saldo inicial, descarte primero la factura con «Ya está en los saldos iniciales»: después la nota se puede aplicar a ese saldo.';
const NOTA_DE_LO_QUE_FALTA =
  'La factura de esta nota todavía no tiene mercadería recibida aquí. Si la nota es de lo que nunca llegó, use «Aplicar la nota»; si es una rebaja de precio, reciba primero la mercadería.';
const RECIBALA_PRIMERO = 'Si la nota es de la mercadería que falta recibir, recíbala primero.';

/** Algo ya se recibió, se aplicó o se descartó de la línea: lo que queda es un resto. */
export const esResto = (linea: LineaPorRecibir): boolean => Number(linea.recibido) > 0 || Number(linea.descartado) > 0;

/** La nota tiene mercadería a la que aplicarse: recibida aquí o del saldo inicial. */
const conMercaderia = (linea: LineaPorRecibir): boolean =>
  linea.facturaConEntradas === true || linea.facturaEnSaldos === true;

/** «Aplicar la nota» tiene algo que ofrecer: mercadería, un flete repartido o algo por recibir. */
export const notaSeAplica = (linea: LineaPorRecibir): boolean =>
  esNotaDeCredito(linea) &&
  (conMercaderia(linea) || linea.facturaConRepartos === true || linea.facturaPorRecibir === true);

/** Las respuestas a «¿Qué cubre la nota?» según lo que el servidor permite y lo que la persona puede hacer. */
export function coberturasDeLaNota(
  { compensables, conEntradas, facturaEnSaldos, fletes }: OpcionesDeLaLinea,
  puede: (permiso: string) => boolean,
): CoberturaDeNota[] {
  const descarta = puede('inventarios.recepciones.descartar');
  const crea = puede('inventarios.recepciones.crear');
  const deMercaderia: CoberturaDeNota[] = conEntradas || facturaEnSaldos ? ['devolvi', 'bajo_precio'] : [];
  const deFlete: CoberturaDeNota[] = fletes.length ? ['bajo_flete'] : [];
  return [
    ...(descarta && compensables.length ? (['nunca_llego'] as const) : []),
    ...(crea ? [...deMercaderia, ...deFlete] : []),
    ...(descarta ? (['no_es_mercaderia'] as const) : []),
  ];
}

function notasDeNotaSinMercaderia(linea: LineaPorRecibir): string[] {
  if (linea.facturaConRepartos) return linea.facturaPorRecibir ? [RECIBALA_PRIMERO] : [];
  if (linea.facturaPorRecibir) return [NOTA_DE_LO_QUE_FALTA];
  const sigue = linea.anteriorALaFechaDeInicio ? ` ${NOTA_SIN_ENTRADAS_ANTERIOR}` : '';
  return [`${NOTA_SIN_ENTRADAS}${sigue}`];
}

/** Lo que la tarjeta de la bandeja le explica a quien va a decidir qué hacer con la línea. */
export function notasDeLaLinea(linea: LineaPorRecibir): string[] {
  if (!esNotaDeCredito(linea)) return linea.anteriorALaFechaDeInicio ? [FACTURA_ANTERIOR] : [];
  if (!conMercaderia(linea)) return notasDeNotaSinMercaderia(linea);
  return linea.anteriorALaFechaDeInicio || linea.facturaEnSaldos ? [NOTA_ANTERIOR] : [];
}

/** Con algo ya aplicado solo se descarta el resto; en una nota sin marca de inventario se aclara por qué. */
export function textoDelBotonDeDescarte(linea: LineaPorRecibir): string {
  if (esResto(linea)) return 'Descartar el resto';
  return esNotaDeCredito(linea) && !linea.esInventario ? 'No es mercadería: descartar' : 'Descartar';
}
