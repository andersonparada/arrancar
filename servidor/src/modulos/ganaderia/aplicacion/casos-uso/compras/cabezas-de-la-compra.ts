import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Compra } from '../../../dominio/compra.js';
import { CompraInvalida } from '../../../dominio/errores-de-salidas.js';
import type { Lote } from '../../../dominio/lote.js';
import { MovimientoDeLote } from '../../../dominio/movimiento-de-lote.js';
import { exigirCabezasALaVista } from '../../../dominio/pares-de-movimientos.js';
import { exigirDesdeElUltimoTraslado } from '../../../dominio/traslados-de-lote.js';
import { exigirClaveConCabezas } from '../../../dominio/reglas-de-compras-y-ventas.js';
import type { LineaDeLoteComprada, SolicitudDeCompra } from '../../dto/compra.dto.js';
import { ClaveDeCapturaReutilizada } from '../../errores-de-pesajes.js';
import { capturaDeDocumento } from '../movimientos-de-lote/captura-de-documento.js';
import { exigirCategoria, lotesBloqueados, vigentes } from '../movimientos-de-lote/libro-del-lote.js';
import { exigirQueSePuedanAnular } from '../movimientos-de-lote/revision-de-anulacion.js';
import type { DependenciasDeCompras } from './dependencias-de-compras.js';

type Libro = Pick<DependenciasDeCompras, 'lotes' | 'movimientos' | 'registros'>;

/** La compra solo mete cabezas a lotes propios, abiertos, de su finca y desde que empezaron. */
function exigirLoteQueReciba(lote: Lote, compra: Compra): void {
  const { localidadId, fecha } = compra.instantanea();
  const datos = lote.instantanea();
  lote.exigirAbierto();
  if (datos.localidadId !== localidadId) throw new CompraInvalida('El lote es de otra finca que la compra.');
  if (datos.propiedad !== 'propio') throw new CompraInvalida('Lo comprado es propio: elija un lote propio.');
  if (fecha < datos.fechaDeInicio) throw new CompraInvalida('La compra es anterior al inicio del lote.');
}

/**
 * La compra que ya guardó esta captura, cuando la señal se cortó y la pantalla la repite.
 * @throws CompraInvalida si lleva cabezas sin clave; ClaveDeCapturaReutilizada si la clave guardó otra cosa.
 */
export async function compraYaRegistrada(
  dependencias: Libro,
  operador: Operador,
  { fecha, animales, lineasDeLote: lineas = [], claveDeCaptura }: SolicitudDeCompra,
): Promise<string | null> {
  if (lineas.length === 0 || animales.length > 0) return null;
  const clave = exigirClaveConCabezas(claveDeCaptura, CompraInvalida);
  const previo = await capturaDeDocumento(operador, dependencias, { clave, fecha, lineas });
  if (!previo) return null;
  if (!previo.compraId) throw new ClaveDeCapturaReutilizada();
  return previo.compraId;
}

interface Ingreso {
  compra: Compra;
  lineas: LineaDeLoteComprada[];
  claveDeCaptura: string | null;
}

function entradaPorCompra(
  operador: Operador,
  datos: { compra: Compra; linea: LineaDeLoteComprada; claveDeCaptura: string | null; renglon: number },
): MovimientoDeLote {
  const { compra, linea, claveDeCaptura, renglon } = datos;
  const { fecha, localidadId } = compra.instantanea();
  return MovimientoDeLote.registrar(Identificador.desde(operador.empresaId), {
    ...linea,
    fecha,
    localidadId,
    tipo: 'compra',
    detalle: null,
    compraId: compra.id.valor,
    claveDeCaptura,
    renglon,
  });
}

/** Suma al libro de cada lote las cabezas compradas. */
export async function ingresarCabezas(
  dependencias: Libro,
  operador: Operador,
  { compra, lineas, claveDeCaptura }: Ingreso,
): Promise<void> {
  if (lineas.length === 0) return;
  const lotes = await lotesBloqueados(
    dependencias,
    lineas.map((l) => l.loteId),
  );
  for (const lote of lotes) {
    const libro = vigentes(await dependencias.movimientos.delLote(lote.id.valor));
    exigirDesdeElUltimoTraslado(libro, compra.instantanea().fecha);
  }
  const movimientos = lineas.map((linea, i) => {
    exigirLoteQueReciba(lotes[i]!, compra);
    exigirCategoria(lotes[i]!, linea.categoria);
    return entradaPorCompra(operador, { compra, linea, claveDeCaptura, renglon: i + 1 });
  });
  await dependencias.movimientos.agregar(movimientos);
}

/**
 * Al anular la compra, saca del libro lo que metió; si de eso ya salieron cabezas, dice qué anular antes.
 * @throws LoteFueraDeLaVista si de una compra de cabezas no se ven todas.
 * @throws SaldoDeLoteInsuficiente, AnteriorAUnTraslado o LoteCerrado.
 */
export async function retirarCabezas(dependencias: Libro, compra: Compra): Promise<void> {
  const suyos = await dependencias.movimientos.deLaCompra(compra.id.valor);
  if (suyos.length === 0) return;
  exigirCabezasALaVista(
    suyos.map((m) => m.instantanea()),
    compra.instantanea().cabezas,
  );
  const loteIds = [...new Set(suyos.map((m) => m.instantanea().loteId))];
  const lotes = await lotesBloqueados(dependencias, loteIds);
  lotes.forEach((lote) => lote.exigirAbierto());
  await exigirQueSePuedanAnular(dependencias, suyos);
  const { anuladoEn, anuladoPor, motivoDeAnulacion } = compra.instantanea();
  const anulacion = { en: anuladoEn!, por: anuladoPor!, motivo: motivoDeAnulacion! };
  suyos.forEach((movimiento) => movimiento.anular(anulacion));
  await dependencias.movimientos.guardarAnulacion(suyos);
}
