import { FechasAbiertasFijas } from './dobles-de-fechas.soporte.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import {
  AuditoriaEnMemoria,
  CorrelativosEnMemoria,
  PublicadorEventosEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../core/compartido/pruebas/dobles-compartidos.js';
import { Ciclo } from '../dominio/ciclo.js';
import {
  ConfiguracionDeCosechasFija,
  CosechasEnMemoria,
  CostosParaCostearFijos,
  InventarioDeCosechasEnMemoria,
  ReferenciasDeCosechasEnMemoria,
  RevisorDeRentaFijo,
  productoDePrueba,
} from './dobles-de-cosechas.js';
import {
  AuxiliarEnMemoria,
  CiclosEnMemoria,
  EnlacesDeOtrosIngresosFijos,
  FechaDeInicioFija,
} from './dobles-de-labores.js';
import type { SolicitudDeCosecha, SolicitudDeProductoCosechado } from '../aplicacion/dto/cosecha.dto.js';
import type { DependenciasDeCosechas } from '../aplicacion/casos-uso/cosechas/dependencias-de-cosechas.js';
import { RegistrarCosecha } from '../aplicacion/casos-uso/cosechas/registrar-cosecha.js';

export const operador = operadorDePrueba();
export const MAIZ = '00000000-0000-4000-8000-0000000000a1';
export const FRIJOL = '00000000-0000-4000-8000-0000000000a2';
export const OTRO = '00000000-0000-4000-8000-0000000000a3';
export const DESTINO_SILO = '00000000-0000-4000-8000-0000000000d1';
export const TODO = { verCostos: true };
export const SIN_COSTOS = { verCostos: false };

export function cicloNuevo(
  cambios: {
    clase?: 'anual' | 'formacion';
    destinoId?: string | null;
    produccionEsperada?: string | null;
    plantacionId?: string;
  } = {},
): Ciclo {
  const { clase = 'anual', destinoId = null, produccionEsperada = '100', plantacionId } = cambios;
  return Ciclo.crear(Identificador.desde(operador.empresaId), {
    codigo: 'MZ-2026',
    nombre: 'Maíz de primera',
    localidadId: crypto.randomUUID(),
    clase,
    cultivoId: crypto.randomUUID(),
    variedadId: null,
    destinoId,
    plantacionId: clase === 'formacion' ? (plantacionId ?? crypto.randomUUID()) : null,
    asociadoACicloId: null,
    divididoDeCicloId: null,
    fechaDeSiembraPlaneada: '2026-05-01',
    fechaDeCosechaEsperada: null,
    produccionEsperada,
    observaciones: null,
    parcelas: [
      {
        parcelaId: crypto.randomUUID(),
        areaSembradaCentesimas: 698_737,
        cantidadOriginal: null,
        unidadOriginal: null,
        varasPorLadoDeCuerda: null,
        factorDeOcupacion: '1',
      },
    ],
  });
}

export let ciclo: Ciclo;
export let cosechas: CosechasEnMemoria;
export let inventario: InventarioDeCosechasEnMemoria;
export let auxiliar: AuxiliarEnMemoria;
export let auditoria: AuditoriaEnMemoria;
export let publicador: PublicadorEventosEnMemoria;
export let costos: CostosParaCostearFijos;
export let configuracion: ConfiguracionDeCosechasFija;
export let referencias: ReferenciasDeCosechasEnMemoria;
export let renta: RevisorDeRentaFijo;
export let enlaces: EnlacesDeOtrosIngresosFijos;
export let dependencias: DependenciasDeCosechas;

export function armar(productos = [productoDePrueba({ articuloId: MAIZ })], cicloDePrueba = cicloNuevo()): void {
  ciclo = cicloDePrueba;
  cosechas = new CosechasEnMemoria();
  inventario = new InventarioDeCosechasEnMemoria();
  auxiliar = new AuxiliarEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  publicador = new PublicadorEventosEnMemoria();
  costos = new CostosParaCostearFijos();
  costos.costos = {
    saldoCentavos: 100_000,
    costoRealCentavos: 100_000,
    presupuestoTotalCentavos: 150_000,
    presupuestoPosteriorCentavos: 0,
    cosechadoQueCuenta: '0.0000',
  };
  /**
   * Cada coproducto del cultivo espera 20 en el ciclo (el principal espera 100): lo normal en una milpa con todo anotado.
   * Las calidades (coproductos que cuentan en la producción) no llevan la suya: van en la del ciclo.
   */
  costos.coproductos = productos
    .filter((producto) => producto.papel === 'coproducto' && !producto.cuentaEnProduccion)
    .map(({ articuloId }) => ({ articuloId, esperado: '20.0000', cosechado: '0.0000' }));
  configuracion = new ConfiguracionDeCosechasFija();
  renta = new RevisorDeRentaFijo();
  enlaces = new EnlacesDeOtrosIngresosFijos();
  referencias = new ReferenciasDeCosechasEnMemoria(productos);
  dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria,
    reloj: { hoy: async () => '2026-10-01' },
    correlativos: new CorrelativosEnMemoria(true),
    publicadorDeEventos: publicador,
    ciclos: new CiclosEnMemoria([ciclo]),
    repositorio: cosechas,
    consultas: cosechas,
    auxiliar,
    referencias,
    costos,
    configuracion,
    inventario,
    fechaDeInicio: new FechaDeInicioFija(),
    fechas: new FechasAbiertasFijas(),
    enlaces,
    renta,
  };
}

export const producto = (
  articuloId: string,
  cambios: Partial<SolicitudDeProductoCosechado> = {},
): SolicitudDeProductoCosechado => ({
  articuloId,
  cantidad: '20',
  calidad: null,
  metodoDeMedicion: 'bascula',
  volumenM3: null,
  densidadTM3: null,
  mermaNormalPct: null,
  humedadPct: null,
  boletaDeBascula: null,
  ...cambios,
});

export const solicitud = (cambios: Partial<SolicitudDeCosecha> = {}): SolicitudDeCosecha => ({
  cicloId: ciclo.id.valor,
  parcelaId: null,
  fecha: '2026-09-15',
  bodegaId: crypto.randomUUID(),
  observaciones: null,
  renglones: [producto(MAIZ)],
  ...cambios,
});

export const registrar = (cambios: Partial<SolicitudDeCosecha> = {}, vista = TODO) =>
  new RegistrarCosecha(dependencias).ejecutar(operador, { solicitud: solicitud(cambios), vista });

/** Cambia las dependencias de la prueba en curso (por ejemplo, con un ciclo cerrado). */
export function usarDependencias(nuevas: DependenciasDeCosechas): void {
  dependencias = nuevas;
}
