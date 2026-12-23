import { randomUUID } from 'node:crypto';
import {
  AuditoriaEnMemoria,
  CorrelativosEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { CuotasEnMemoria } from '../../../pruebas/dobles-de-cuotas.js';
import {
  ContratosEnMemoria,
  RamasEnMemoria,
  ReferenciasDeContratosEnMemoria,
} from '../../../pruebas/dobles-de-contratos.js';
import {
  AvisosDeParcelaEnMemoria,
  ConfiguracionDeParcelasFija,
  LigasEnMemoria,
  MedicionesEnMemoria,
  ParcelasEnMemoria,
} from '../../../pruebas/dobles-de-parcelas.js';
import { usosYEventosEnMemoria } from '../../../pruebas/dobles-de-usos.js';
import type { SolicitudDeContrato } from '../../dto/contrato.dto.js';
import type { SolicitudDeParcela } from '../../dto/parcela.dto.js';
import { CrearParcela } from '../parcelas/crear-parcela.js';
import { DesmarcarCuota } from '../cuotas/desmarcar-cuota.js';
import { MarcarCuota } from '../cuotas/marcar-cuota.js';
import { OmitirCuota } from '../cuotas/omitir-cuota.js';
import { AnularContrato } from './anular-contrato.js';
import { EditarContrato } from './editar-contrato.js';
import { EliminarContrato } from './eliminar-contrato.js';
import { ListarContratos } from './listar-contratos.js';
import { ObtenerContrato } from './obtener-contrato.js';
import { RegistrarContrato } from './registrar-contrato.js';
import { TerminarContrato } from './terminar-contrato.js';

export const operador = operadorDePrueba();

/** Un contrato de arrendamiento en dinero, de un año, sobre las parcelas dadas. */
export const contrato = (
  base: { localidadId: string; contraparteId: string; parcelaIds: string[] },
  cambios: Partial<SolicitudDeContrato> = {},
): SolicitudDeContrato => ({
  localidadId: base.localidadId,
  clase: 'arrendamiento',
  lado: 'recibido',
  contraparteId: base.contraparteId,
  fechaDeInicio: '2026-01-01',
  fechaDeFin: '2026-12-31',
  prorrogaAutomatica: false,
  formaDeRenta: 'dinero',
  periodicidad: 'mensual',
  montoPorPeriodo: '1500',
  moneda: 'GTQ',
  montoIncluyeIva: false,
  cantidadPorPeriodo: null,
  unidadDeEspecie: null,
  porcentajeDeCosecha: null,
  producto: null,
  articuloId: null,
  unidadDeEspecieId: null,
  diaDeVencimiento: 5,
  mesesDeRentaAnticipada: 0,
  iusiACargoDe: 'arrendador',
  tipoDeDocumento: 'documento_privado',
  documento: null,
  inscrito: false,
  fechaDeInscripcion: null,
  datosDeInscripcion: null,
  observaciones: null,
  parcelas: base.parcelaIds.map((parcelaId) => ({ parcelaId, superficieM2: null })),
  abrirUsoCedido: true,
  ...cambios,
});

const nuevaParcela = (localidadId: string, codigo: string): SolicitudDeParcela => ({
  localidadId,
  parcelaMadreId: null,
  tipoId: randomUUID(),
  codigo,
  nombre: `Potrero ${codigo}`,
  formaDeTenencia: 'propia',
  latitud: null,
  longitud: null,
  colindanciaNorte: null,
  colindanciaSur: null,
  colindanciaOriente: null,
  colindanciaPoniente: null,
  observaciones: null,
  inmuebles: [],
  medicion: null,
});

/** Los casos de uso de los contratos con todo en memoria, un tercero y dos parcelas de una localidad. */
export async function armarCasosDeContratos() {
  const parcelas = new ParcelasEnMemoria();
  const mediciones = new MedicionesEnMemoria();
  const auditoria = new AuditoriaEnMemoria();
  const avisos = new AvisosDeParcelaEnMemoria();
  const memoria = usosYEventosEnMemoria();
  const contratos = new ContratosEnMemoria(parcelas);
  const referencias = new ReferenciasDeContratosEnMemoria();
  const cuotas = new CuotasEnMemoria(contratos);
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: parcelas,
    consultas: parcelas,
    ligas: new LigasEnMemoria(),
    mediciones,
    consultasDeMediciones: mediciones,
    ...memoria,
    configuracion: new ConfiguracionDeParcelasFija(),
    avisos,
    reloj: new RelojFijo('2026-11-24'),
    auditoria,
    contratos,
    consultasDeContratos: contratos,
    referencias,
    ramas: new RamasEnMemoria(parcelas),
    cuotas,
    consultasDeCuotas: cuotas,
    correlativos: new CorrelativosEnMemoria(),
    modulosActivos: { activosPara: async () => new Set(['inventarios']) },
  };
  const casos = {
    registrar: new RegistrarContrato(dependencias),
    editar: new EditarContrato(dependencias),
    terminar: new TerminarContrato(dependencias),
    anular: new AnularContrato(dependencias),
    eliminar: new EliminarContrato(dependencias),
    listar: new ListarContratos(dependencias),
    obtener: new ObtenerContrato(dependencias),
    marcar: new MarcarCuota(dependencias),
    desmarcar: new DesmarcarCuota(dependencias),
    omitir: new OmitirCuota(dependencias),
  };
  const localidadId = randomUUID();
  const crear = new CrearParcela(dependencias);
  const primera = await crear.ejecutar(operador, nuevaParcela(localidadId, 'P1'));
  const segunda = await crear.ejecutar(operador, nuevaParcela(localidadId, 'P2'));
  const contraparteId = randomUUID();
  referencias.terceros.set(contraparteId, 'Juan Pérez');
  const base = { localidadId, contraparteId, parcelaIds: [primera.id] };
  return {
    casos,
    auditoria,
    documentos: memoria.documentos,
    mediciones,
    avisos,
    eventos: memoria.publicadorDeEventos,
    usos: memoria.usos,
    contratos,
    cuotas,
    referencias,
    parcelas,
    dependencias,
    base,
    segundaParcelaId: segunda.id,
  };
}
