/**
 * El escenario de CT-ORI-g sobre dobles en memoria: las cuentas de la puente y los eventos de compras, notas, descartes y
 * costos de activos fijos. La contabilidad empieza el 2026-01-01.
 */
import type { EventoRegistrado } from '../../core/contratos/core.contratos.js';
import { armarEscenarioDeHechos, datosDeFactura, eventoRegistrado, operador } from './escenario-de-hechos.soporte.js';

export { operador };

export type CuentaDeLaPuente =
  'puente' | 'transitoria' | 'ajustes' | 'activo' | 'importacion' | 'gasto' | 'recuperacion' | 'ivaNoAcreditable';

export async function armarEscenarioDeLaPuente() {
  const e = await armarEscenarioDeHechos();
  const crear = async (codigo: string, nombre: string) => (await e.crearDetalle({ codigo, nombre })).id;
  const deResultados = async (codigo: string, nombre: string) =>
    (await e.crearDetalle({ codigo, nombre, ...RESULTADOS })).id;
  const cuentas: Record<CuentaDeLaPuente, string> = {
    puente: await crear('1.8', 'Compras de activos por capitalizar'),
    transitoria: await crear('1.9', 'Apertura por regularizar'),
    ajustes: e.cuentasDeHechos.reversa.id,
    activo: await crear('1.6', 'Vehículos'),
    importacion: await crear('1.4', 'Proveedores del exterior'),
    gasto: e.cuentasDeHechos.gasto.id,
    recuperacion: await deResultados('2.3', 'Recuperación de costos'),
    ivaNoAcreditable: await deResultados('2.4', 'IVA no acreditable'),
  };
  e.enlaces.enlazar('puente_compras_de_activos', cuentas.puente);
  e.enlaces.enlazar('apertura_por_regularizar', cuentas.transitoria);
  e.enlaces.enlazar('ajustes_de_ejercicios_anteriores', cuentas.ajustes);
  e.enlaces.enlazar('activo_fijo', cuentas.activo, 'clase-1');
  e.enlaces.enlazar('costos_manuales_de_activos', cuentas.importacion, 'importacion');
  e.enlaces.enlazar('otros_ingresos', cuentas.recuperacion);
  let numero = 0;
  return {
    ...e,
    cuentas,
    avisar: (...eventos: EventoRegistrado[]) =>
      e.avisar(...eventos.map((evento) => Object.assign(evento, { numero: ++numero }))),
    /** Lo que queda en la cuenta (Debe menos Haber) con las partidas automáticas vigentes y anuladas sin contar. */
    saldo: (cuentaId: string, ejercicio?: number) =>
      e
        .partidasAutomaticas()
        .filter((partida) => partida.instantanea().estado === 'contabilizada')
        .filter((partida) => !ejercicio || partida.ejercicio === ejercicio)
        .flatMap((partida) => partida.instantanea().lineas)
        .filter((linea) => linea.cuentaId === cuentaId)
        .reduce((suma, linea) => suma + linea.debe - linea.haber, 0),
  };
}

export type EscenarioDeLaPuente = Awaited<ReturnType<typeof armarEscenarioDeLaPuente>>;

const RESULTADOS = {
  tipo: 'resultados',
  claseDeFlujo: 'operacion',
  naturaleza: 'deudora',
  rubro: 'gastos_de_administracion',
} as const;

/** Una factura de activo fijo de Q1,000.00 más IVA (`doc-1`, `linea-1`). */
export const facturaDeActivo = (fecha = '2026-03-10', { ivaNoAcreditableCentavos = 0 } = {}) => {
  const datos = datosDeFactura({ fechaEmision: fecha, fechaDeEfecto: fecha, ...periodoDe(fecha) });
  const lineas = [{ ...datos.lineas[0]!, id: 'linea-1', esActivoFijo: true, ivaNoAcreditableCentavos }];
  return eventoRegistrado('libro-de-compras.documento_registrado', { ...datos, tieneActivoFijo: true, lineas }, 3);
};

const periodoDe = (fecha: string) => ({ periodoDelLibro: `${fecha.slice(0, 7)}-01` });

/** La nota de crédito con marca de activo fijo de Q1,000.00 más IVA sobre `doc-1` (`doc-nc`, `linea-nc`). */
export const notaMarcada = (fecha: string) => {
  const evento = notaSinMarca(fecha);
  const datos = evento.datos as { lineas: object[] };
  const lineas = [{ ...datos.lineas[0]!, esActivoFijo: true }];
  return { ...evento, datos: { ...datos, tieneActivoFijo: true, lineas } };
};

/** La nota de crédito sin marca de Q1,000.00 más IVA sobre `doc-1` (`doc-nc`, `linea-nc`). */
export const notaSinMarca = (fecha = '2026-03-12', { ivaNoAcreditableCentavos = 0, fechaDeLaFactura = fecha } = {}) => {
  const datos = datosDeFactura({ fechaEmision: fecha, fechaDeEfecto: fecha, ...periodoDe(fecha) });
  const lineas = [{ ...datos.lineas[0]!, id: 'linea-nc', ivaNoAcreditableCentavos }];
  return eventoRegistrado(
    'libro-de-compras.documento_registrado',
    {
      ...datos,
      documentoId: 'doc-nc',
      tipo: 'nota_de_credito',
      documentoAfectadoId: 'doc-1',
      documentoAfectado: { fechaDeEfecto: fechaDeLaFactura },
      lineas,
    },
    3,
  );
};

export const compraDeLaNota = (cambios: Record<string, unknown> = {}) => ({
  documentoId: 'doc-nc',
  lineaId: 'linea-nc',
  conceptoDeCompraId: 'concepto-1',
  esNotaDeCredito: true,
  enPuente: false,
  costoCentavos: 100_000,
  ivaNoAcreditableCentavos: 0,
  emisionDeLaFacturaAfectada: '2026-03-10' as string | null,
  ...cambios,
});

interface CostoDeNota {
  clave?: string;
  fecha: string;
  compra?: ReturnType<typeof compraDeLaNota>;
  enMejora?: boolean;
  enConstruccion?: boolean;
  esReclasificacion?: boolean;
}

const delActivo = {
  empresaId: operador.empresaId,
  activoId: 'activo-1',
  claseId: 'clase-1',
  tipoDeRegistro: 'activo',
};

/** El costo de la nota tal como va en `activo_capitalizado` y `mejora_capitalizada`. */
const costoDeLaNota = ({ clave = 'costo-nc', compra = compraDeLaNota() }: CostoDeNota) => ({
  costoId: clave,
  origen: 'linea_de_compra',
  claseDeCosto: 'nota_de_credito',
  documentoDeCompraId: compra.documentoId,
  lineaDeDocumentoId: compra.lineaId,
  montoCentavos: -compra.costoCentavos,
  aplicaAlLibroFiscal: true,
  noEsEdificacion: false,
  compra,
  conceptoDeGastoId: null,
  contrapartida: null,
  clasificacionId: clave,
});

/** La nota aplicada a un activo (o en una mejora, con `enMejora`). */
export function notaAplicada(datos: CostoDeNota): EventoRegistrado {
  const { fecha, enMejora = false, enConstruccion = false, esReclasificacion = false } = datos;
  const costo = costoDeLaNota(datos);
  const comunes = { ...delActivo, fecha, enConstruccion, esReclasificacion, costos: [costo] };
  if (!enMejora) return eventoRegistrado('activos-fijos.activo_capitalizado', comunes, 2);
  const mejora = { mejoraId: `mejora-${costo.costoId}`, clase: 'mejora', montoCentavos: costo.montoCentavos };
  return eventoRegistrado('activos-fijos.mejora_capitalizada', { ...comunes, ...mejora, excesoContableCentavos: 0 }, 2);
}

/** Se anuló el costo de la nota. */
export function notaQuitada(datos: CostoDeNota): EventoRegistrado {
  const { fecha, enMejora = false, enConstruccion = false, esReclasificacion = false } = datos;
  const costo = costoDeLaNota(datos);
  const salida = enMejora
    ? { evento: 'activos-fijos.mejora_capitalizada', llave: 'mejoraId', valor: `mejora-${costo.costoId}` }
    : { evento: 'activos-fijos.activo_capitalizado', llave: 'activoId', valor: 'activo-1' };
  return eventoRegistrado(
    'activos-fijos.costo_anulado',
    { ...delActivo, ...costo, fecha, enConstruccion, esReclasificacion, salida },
    2,
  );
}

/** La compra entera de `doc-1`, como va en un descarte o en un costo. */
export const compraDeActivo = (cambios: Record<string, unknown> = {}) => ({
  documentoId: 'doc-1',
  lineaId: 'linea-1',
  conceptoDeCompraId: 'concepto-1',
  esNotaDeCredito: false,
  enPuente: true,
  costoCentavos: 100_000,
  ivaNoAcreditableCentavos: 0,
  emisionDeLaFacturaAfectada: null as string | null,
  ...cambios,
});

export const descarte = (cambios: Record<string, unknown> = {}) =>
  eventoRegistrado('activos-fijos.linea_descartada', {
    ...compraDeActivo(),
    empresaId: operador.empresaId,
    descarteId: 'descarte-1',
    fecha: '2026-03-20',
    causa: 'gasto',
    conceptoDeGastoId: 'concepto-1',
    descartadaEn: null,
    ...cambios,
  });

export const devolucion = (cambios: Record<string, unknown> = {}) =>
  eventoRegistrado('activos-fijos.linea_devuelta', {
    ...compraDeActivo(),
    empresaId: operador.empresaId,
    descarteId: 'descarte-1',
    fecha: '2026-03-25',
    ...cambios,
  });

interface CostoDeControl {
  clave: string;
  fecha: string;
  compra?: ReturnType<typeof compraDeActivo>;
}

const costoDeControl = ({ clave, compra = compraDeActivo() }: CostoDeControl) => ({
  ...costoDeLaNota({ clave, fecha: '', compra }),
  claseDeCosto: compra.esNotaDeCredito ? 'nota_de_credito' : 'adquisicion',
  montoCentavos: compra.esNotaDeCredito ? -compra.costoCentavos : compra.costoCentavos,
  conceptoDeGastoId: 'concepto-1' as string | null,
});

const deControl = { ...delActivo, tipoDeRegistro: 'bien_de_control', enConstruccion: false, esReclasificacion: false };

/** Varias líneas (X e Y) llevadas juntas a un bien de control; con `sinConcepto`, esa queda sin concepto de gasto. */
export const aControlVarias = (fecha: string, costos: CostoDeControl[], sinConcepto?: string) =>
  eventoRegistrado(
    'activos-fijos.activo_capitalizado',
    {
      ...deControl,
      fecha,
      costos: costos.map((datos) => ({
        ...costoDeControl(datos),
        ...(datos.clave === sinConcepto ? { conceptoDeGastoId: null } : {}),
      })),
    },
    2,
  );

/** La factura de la segunda línea (`doc-2`, `linea-2`), para los casos con X e Y. */
export function facturaDeLaOtraLinea(fecha: string): EventoRegistrado {
  const evento = facturaDeActivo(fecha);
  const datos = evento.datos as { lineas: object[] };
  const lineas = [{ ...datos.lineas[0]!, id: 'linea-2' }];
  return { ...evento, datos: { ...datos, documentoId: 'doc-2', lineas } };
}

/** La compra de `doc-2`. */
export const compraDeLaOtraLinea = () => compraDeActivo({ documentoId: 'doc-2', lineaId: 'linea-2' });

/** Parte (o todo) de una línea llevada a un bien de control. */
export const aControl = (datos: CostoDeControl) =>
  eventoRegistrado(
    'activos-fijos.activo_capitalizado',
    { ...deControl, fecha: datos.fecha, costos: [costoDeControl(datos)] },
    2,
  );

export const controlAnulado = (datos: CostoDeControl) =>
  eventoRegistrado(
    'activos-fijos.costo_anulado',
    {
      ...deControl,
      ...costoDeControl(datos),
      fecha: datos.fecha,
      salida: { evento: 'activos-fijos.activo_capitalizado', llave: 'activoId', valor: 'activo-1' },
    },
    2,
  );
