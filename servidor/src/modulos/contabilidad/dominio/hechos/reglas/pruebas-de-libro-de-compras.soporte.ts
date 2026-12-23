import type {
  DatosDeDocumentoRegistrado,
  LineaDeDocumentoRegistrado,
} from '../../../../core/contratos/libro-de-compras.contratos.js';
import type { ContextoDeReglas, EventoParaRegla, LineaPlanificada, PlanDeHecho } from '../plan-de-hecho.js';
import { ReglaDeDocumentoRegistrado } from './libro-de-compras-registrado.js';

/** Lo común de las pruebas de las reglas del libro de compras. */
export const CONTEXTO: ContextoDeReglas = {
  fechaDeInicio: '2026-01-01',
  inicioDeLaEmpresa: null,
  aperturaArmadaEn: null,
  ejerciciosCerrados: new Set(),
  comisionesConFactura: 'por_libro_de_compras',
  ajusteDeLoSalido: 'segun_destino',
};

export const linea = (cambios: Partial<LineaDeDocumentoRegistrado> = {}): LineaDeDocumentoRegistrado => ({
  numero: 1,
  conceptoId: 'concepto-1',
  tipo: 'bien',
  esActivoFijo: false,
  esCombustible: false,
  baseCentavos: 100_000,
  ivaCentavos: 12_000,
  ivaNoAcreditableCentavos: 0,
  idpCentavos: 0,
  exentoCentavos: 0,
  otrosImpuestosCentavos: 0,
  totalCentavos: 112_000,
  ...cambios,
});

export const documento = (cambios: Partial<DatosDeDocumentoRegistrado> = {}): DatosDeDocumentoRegistrado => ({
  documentoId: 'doc-1',
  tipo: 'factura',
  proveedorId: 'prov-1',
  documentoAfectadoId: null,
  fechaEmision: '2026-03-10',
  totalCentavos: 112_000,
  retencionesCentavos: 0,
  tieneActivoFijo: false,
  empresaId: 'empresa-1',
  destino: 'cuentas-por-pagar',
  fechaDeEfecto: '2026-03-10',
  periodoDelLibro: '2026-03-01',
  regimenIva: 'general',
  regimenIsr: 'utilidades',
  serie: 'A',
  numero: '123',
  nitEmisor: '1234567',
  lineas: [linea()],
  retenciones: [],
  documentoAfectado: null,
  ...cambios,
});

export const evento = (datos: object, nombre: string, version = 2): EventoParaRegla => ({
  id: 'evento-1',
  nombre,
  version,
  datos,
  ocurridoEn: new Date('2026-03-10T12:00:00Z'),
});

export function lineasDe(plan: PlanDeHecho): LineaPlanificada[] {
  if (plan.tipo !== 'partida') throw new Error('Se esperaba una partida.');
  return plan.partida.lineas;
}

export const suma = (lineas: LineaPlanificada[], lado: 'debe' | 'haber') =>
  lineas.reduce((total, l) => total + l[lado], 0);
export const registrar = (datos: DatosDeDocumentoRegistrado, contexto = CONTEXTO) =>
  new ReglaDeDocumentoRegistrado().planear(evento(datos, 'libro-de-compras.documento_registrado'), contexto);
export const con = (lineas: LineaPlanificada[], rol: string) => lineas.filter((l) => l.rol === rol);
