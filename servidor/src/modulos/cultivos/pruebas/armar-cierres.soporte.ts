import {
  AuditoriaEnMemoria,
  PublicadorEventosEnMemoria,
  UnidadDeTrabajoEnMemoria,
} from '../../core/compartido/pruebas/dobles-compartidos.js';
import { RevisorDeRentaDelCierre } from '../aplicacion/casos-uso/cierres/revisor-de-renta-del-cierre.js';
import { ComprobadorDeReapertura } from '../aplicacion/casos-uso/cierres/comprobador-de-reapertura.js';
import type { DependenciasDeCierres } from '../aplicacion/casos-uso/cierres/dependencias-de-cierres.js';
import type { RenglonDeCosechaParaCerrar } from '../aplicacion/puertos/cierres.js';
import type { ConsultasCiclos } from '../aplicacion/puertos/repositorio-ciclos.js';
import type { ConsultasPlantaciones } from '../aplicacion/puertos/repositorio-plantaciones.js';
import type { MetodoDelCierre } from '../aplicacion/dto/cierre.dto.js';
import type { ConfiguracionDeCierre } from '../aplicacion/puertos/cierres.js';
import { contrato } from '../dominio/reglas-de-renta.soporte.js';
import { PARCELA_1, PARCELA_2, cicloPorDividir, operadorDeDivisiones } from './armar-divisiones.soporte.js';
import {
  CierresEnMemoria,
  CostosParaCerrarFijos,
  PlantacionesEnMemoria,
  InventarioParaCerrarEnMemoria,
} from './dobles-de-cierres.js';
import { ContratosDeRentaFijos, RentasDelCicloEnMemoria } from './dobles-de-rentas-del-cierre.js';
import { ConfiguracionDeRentaFija, CosechadoFijo } from './dobles-de-renta.soporte.js';
import { OcupacionEnMemoria, PARCELA_EN_FECHA } from './dobles-de-reapertura.js';
import { AuxiliarEnMemoria, CiclosEnMemoria } from './dobles-de-labores.js';

export const operadorDeCierres = operadorDeDivisiones;
export const MAIZ = 'articulo-maiz';
export const FRIJOL = 'articulo-frijol';
export const TODO = { verCostos: true };

/** Un renglón de cosecha de la prueba: cantidad 100, valor de referencia Q1,000.00 y sin costo provisional. */
export function renglonDeCosecha(
  id: string,
  cambios: Partial<RenglonDeCosechaParaCerrar> = {},
): RenglonDeCosechaParaCerrar {
  return {
    ...{ renglonId: id, cosechaId: `cosecha-${id}`, documentoDeInventarioId: `doc-${id}`, movimientoId: `mov-${id}` },
    ...{ articuloId: MAIZ, articuloNombre: 'Maíz', papel: 'principal', cantidadEnDiezmilesimas: 1_000_000 },
    ...{ valorDeReferenciaCentavos: 100_000, costosDeVentaCentesimas: null, costoProvisionalCentavos: 0 },
    fecha: '2026-09-15',
    ...cambios,
  };
}

/** El contrato de renta en porcentaje (10 %) de las dos parcelas del ciclo. */
export const contratoEnPorcentaje = () =>
  contrato({
    formaDeRenta: 'especie_porcentaje',
    porcentajeDeCosecha: '10',
    periodicidad: null,
    parcelaIds: [PARCELA_1, PARCELA_2],
  });

/** Todo lo que necesitan las pruebas del cierre, en memoria: un ciclo anual en curso con sus parcelas. */
export function armarCierres() {
  const ciclo = cicloPorDividir();
  const auxiliar = new AuxiliarEnMemoria();
  const auditoria = new AuditoriaEnMemoria();
  const publicador = new PublicadorEventosEnMemoria();
  const costos = new CostosParaCerrarFijos(auxiliar);
  const cierres = new CierresEnMemoria();
  const inventario = new InventarioParaCerrarEnMemoria();
  const rentas = new RentasDelCicloEnMemoria();
  const contratos = new ContratosDeRentaFijos();
  const cosechado = new CosechadoFijo();
  const politica = new ConfiguracionDeRentaFija();
  const configuracion = {
    ...{ avisar: true, fecha: 'ultimo_movimiento' as 'ultimo_movimiento' | 'hoy' },
    reabrir: 'por_fechas_reales' as 'por_fechas_reales' | 'rechazar',
    metodo: {
      coproductoAparte: 'equivalente_por_valor',
      subproductoAparte: 'valor_neto_con_tope',
      sinProduccionEsperada: 'avisar',
    } as Omit<MetodoDelCierre, 'origen'>,
    metodoVigente: async () => ({ ...configuracion.metodo }),
    avisarSubproductoPendiente: async () => configuracion.avisar,
    fechaSugerida: async () => configuracion.fecha,
    reabrirConParcelaOcupada: async () => configuracion.reabrir,
  };
  const parcelasOcupadas = new OcupacionEnMemoria();
  const plantaciones = new PlantacionesEnMemoria();
  const dependencias: DependenciasDeCierres = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria,
    reloj: { hoy: async () => '2026-10-20' },
    publicadorDeEventos: publicador,
    ciclos: new CiclosEnMemoria([ciclo]),
    plantaciones,
    consultasDePlantaciones: {
      obtener: async (id: string) => ({
        ...plantaciones.plantaciones.find((p) => p.id.valor === id)?.instantanea(),
        id,
        parcelas: [{ parcelaId: 'parcela-1' }],
      }),
    } as unknown as ConsultasPlantaciones,
    consultasDeCiclos: { obtener: async (id: string) => ({ id, estado: 'en_curso' }) } as unknown as ConsultasCiclos,
    auxiliar,
    repositorio: cierres,
    consultas: cierres,
    costos,
    inventario,
    fechas: { primerDiaAbierto: async () => null },
    configuracion: configuracion as ConfiguracionDeCierre & typeof configuracion,
    renta: new RevisorDeRentaDelCierre({ rentas, contratos, cosechado, politica }),
    repartos: { mesesSinElCiclo: async () => [] },
    manoDeObra: { delCiclo: async () => null },
    devoluciones: { pendientesDe: async () => [], devolver: async () => ({ recalculo: null, ajustes: [] }) },
    costosDePlanilla: { enVariacion: async () => [] } as unknown as DependenciasDeCierres['costosDePlanilla'],
    referencias: { insumos: async () => new Map() },
    reapertura: new ComprobadorDeReapertura({
      validador: parcelasOcupadas,
      ocupacion: parcelasOcupadas,
      parcelas: {
        enFecha: async (_o, parcelaId) => ({ ...PARCELA_EN_FECHA, nombre: `Parcela ${parcelaId.slice(-2)}` }),
      },
      configuracion: configuracion as ConfiguracionDeCierre & typeof configuracion,
    }),
  };
  return {
    ...{ ciclo, auxiliar, auditoria, publicador, costos, cierres, inventario, rentas, contratos, plantaciones },
    ...{ cosechado, politica, configuracion, dependencias, parcelasOcupadas },
  };
}

/** El ciclo lleva Q300.00 de costo real; el maíz entró a Q200.00 y vale Q1,000.00. */
export function conCosecha(
  a: Pick<ReturnType<typeof armarCierres>, 'costos'>,
  cambios: { real?: number; provisional?: number } = {},
): void {
  const { real = 30_000, provisional = 20_000 } = cambios;
  a.costos.totalesFijos = {
    ...{ costoRealCentavos: real, costoProvisionalCentavos: provisional, perdidasCentavos: 0 },
    ...{ saldoCentavos: real - provisional, trasladoAActivoCentavos: 0 },
  };
  a.costos.renglonesFijos = [renglonDeCosecha('a', { costoProvisionalCentavos: provisional })];
}
