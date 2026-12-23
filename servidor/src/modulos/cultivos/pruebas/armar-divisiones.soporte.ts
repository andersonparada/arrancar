import { Identificador } from '../../core/compartido/dominio/identificador.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../core/compartido/pruebas/dobles-compartidos.js';
import { ConversorDeSuperficies } from '../aplicacion/conversor-de-superficies.js';
import type { DependenciasDeDivisiones } from '../aplicacion/casos-uso/divisiones/dependencias-de-divisiones.js';
import type { SolicitudDeDivision } from '../aplicacion/dto/division.dto.js';
import type { ConsultasCiclos } from '../aplicacion/puertos/repositorio-ciclos.js';
import type { RepositorioDePresupuesto } from '../aplicacion/puertos/presupuesto.js';
import type { ReferenciasDeSiembras } from '../aplicacion/puertos/siembras.js';
import type { ValidadorDeAreaSembrada } from '../aplicacion/validador-de-area-sembrada.js';
import { Ciclo } from '../dominio/ciclo.js';
import type { RenglonDePresupuesto } from '../dominio/renglon-de-presupuesto.js';
import { AuxiliarEnMemoria, CiclosEnMemoria } from './dobles-de-labores.js';
import { CostosFijos, DivisionesEnMemoria, FotosDeDivisionEnMemoria } from './dobles-de-divisiones.js';
import { ProduccionesEsperadasPorCiclo } from './dobles-de-producciones-esperadas.js';

export const operadorDeDivisiones = operadorDePrueba();
export const RUBRO_A = '00000000-0000-4000-8000-0000000000b1';
export const RUBRO_B = '00000000-0000-4000-8000-0000000000b2';
export const PARCELA_1 = '00000000-0000-4000-8000-0000000000a1';
export const PARCELA_2 = '00000000-0000-4000-8000-0000000000a2';
const LOCALIDAD = '00000000-0000-4000-8000-0000000000f1';

/** Un ciclo anual en curso con dos parcelas de 1 000 m² cada una (2 000 m² en total). */
export function cicloPorDividir(): Ciclo {
  const parcela = (parcelaId: string) => ({
    parcelaId,
    areaSembradaCentesimas: 100_000,
    cantidadOriginal: null,
    unidadOriginal: null,
    varasPorLadoDeCuerda: null,
    factorDeOcupacion: '1',
  });
  const ciclo = Ciclo.crear(Identificador.desde(operadorDeDivisiones.empresaId), {
    codigo: 'MAIZ-1',
    nombre: 'Milpa de primera',
    localidadId: LOCALIDAD,
    clase: 'anual',
    cultivoId: crypto.randomUUID(),
    variedadId: null,
    destinoId: null,
    plantacionId: null,
    asociadoACicloId: null,
    divididoDeCicloId: null,
    fechaDeSiembraPlaneada: '2026-05-01',
    fechaDeCosechaEsperada: null,
    produccionEsperada: '100',
    observaciones: null,
    parcelas: [parcela(PARCELA_1), parcela(PARCELA_2)],
  });
  ciclo.registrarSiembra('2026-05-02');
  return ciclo;
}

/** Los m² que pasan a un ciclo nuevo, escritos en metros cuadrados. */
export const solicitudDeDivision = (cambios: Partial<SolicitudDeDivision> = {}): SolicitudDeDivision => ({
  fecha: '2026-07-01',
  codigo: 'SILO-1',
  nombre: 'Milpa para silo',
  destinoId: null,
  parcelas: [{ parcelaId: PARCELA_1, cantidad: '500', unidad: 'm2', varasPorLadoDeCuerda: null }],
  produccionEsperada: null,
  produccionEsperadaDelOrigen: null,
  observaciones: null,
  copiarPresupuesto: false,
  ...cambios,
});

/**
 * Todo lo que necesitan las pruebas de las divisiones, en memoria: un ciclo de 2 000 m² y, en el auxiliar, Q1,000.00 de
 * un rubro y Q500.00 de otro.
 */
export function armarDivisiones() {
  const origen = cicloPorDividir();
  const ciclos = new CiclosEnMemoria([origen]);
  const divisiones = new DivisionesEnMemoria();
  const auxiliar = new AuxiliarEnMemoria();
  const auditoria = new AuditoriaEnMemoria();
  const costos = new CostosFijos([
    { rubroId: RUBRO_A, centavos: 100_000 },
    { rubroId: RUBRO_B, centavos: 50_000 },
  ]);
  const presupuestoDelOrigen: RenglonDePresupuesto[] = [];
  const produccionesEsperadas = new ProduccionesEsperadasPorCiclo();
  const validadas: unknown[] = [];
  const inicioDeLaEmpresa: { valor: string | null } = { valor: '2026-01-01' };
  const dependencias: DependenciasDeDivisiones = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria,
    reloj: { hoy: async () => '2026-07-10' },
    ciclos,
    consultasDeCiclos: {
      obtener: async (id: string) => ({
        ...{ id, estado: 'en_curso' },
        produccionEsperada: (await ciclos.buscarBloqueando(Identificador.desde<'Ciclo'>(id)))?.instantanea()
          .produccionEsperada,
      }),
    } as unknown as ConsultasCiclos,
    referencias: {
      destinoExiste: async () => true,
      parcelasConLabores: async () => [],
      parcelasConCosechas: async () => [],
      asociadosAbiertosDe: async () => [],
    } as unknown as ReferenciasDeSiembras,
    conversor: new ConversorDeSuperficies({
      factores: async () => ({
        metrosPorVara: 0.836,
        varasCuadradasPorManzana: 10_000,
        varasCuadradasPorCaballeria: 640_000,
      }),
      varasPorLadoDeCuerda: async () => 25,
      unidadParaMostrar: async () => 'manzana',
    }),
    fotos: new FotosDeDivisionEnMemoria(auditoria),
    validador: { validar: async (_operador, pedido) => void validadas.push(pedido) } as ValidadorDeAreaSembrada,
    auxiliar,
    repositorio: divisiones,
    consultas: divisiones,
    costos,
    presupuesto: {
      buscar: async (id) => presupuestoDelOrigen.find((r) => r.id.valor === id.valor) ?? null,
      deCiclo: async (cicloId) => presupuestoDelOrigen.filter((r) => r.instantanea().cicloId === cicloId),
      agregar: async (renglones) => void presupuestoDelOrigen.push(...renglones),
      guardar: async (renglon) => {
        const posicion = presupuestoDelOrigen.findIndex((r) => r.id.valor === renglon.id.valor);
        if (posicion >= 0) presupuestoDelOrigen[posicion] = renglon;
      },
      eliminar: async (id) => {
        const posicion = presupuestoDelOrigen.findIndex((r) => r.id.valor === id.valor);
        if (posicion >= 0) presupuestoDelOrigen.splice(posicion, 1);
      },
    } satisfies RepositorioDePresupuesto,
    produccionesEsperadas: { repositorio: produccionesEsperadas, consultas: produccionesEsperadas },
    fechaDeInicio: { obtener: async () => inicioDeLaEmpresa.valor },
    configuracion: { politicaDeCostoTardio: async () => 'repartir' },
  };
  return {
    origen,
    ciclos,
    divisiones,
    auxiliar,
    auditoria,
    costos,
    /** Todos los renglones de presupuesto de todos los ciclos (el origen y el nuevo). */
    presupuestoDelOrigen,
    produccionesEsperadas,
    validadas,
    inicioDeLaEmpresa,
    dependencias,
  };
}
