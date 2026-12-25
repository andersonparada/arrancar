import { Identificador } from '../../core/compartido/dominio/identificador.js';
import {
  AuditoriaEnMemoria,
  PublicadorEventosEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../core/compartido/pruebas/dobles-compartidos.js';
import type { DependenciasDeRepartos } from '../aplicacion/casos-uso/repartos/dependencias-de-repartos.js';
import { Ciclo } from '../dominio/ciclo.js';
import { FechasAbiertasFijas, ReferenciasDeAsignacionesEnMemoria } from './dobles-de-asignaciones.js';
import { AuxiliarEnMemoria, CiclosEnMemoria } from './dobles-de-labores.js';
import {
  BolsaFija,
  CiclosEnMarchaFijos,
  ConfiguracionDeRepartoFija,
  JornalesRepetidosFijos,
  RepartosEnMemoria,
  SuperficieUtilFija,
} from './dobles-de-repartos.js';

export const operadorDeRepartos = operadorDePrueba();
export const RUBRO_DE_REPARTOS = '00000000-0000-4000-8000-0000000000b1';
export const LOCALIDAD_DE_REPARTOS = '00000000-0000-4000-8000-0000000000f1';
const PARCELA = '00000000-0000-4000-8000-0000000000a1';

/** Un ciclo de media finca (5 000 m²) en marcha desde el 1 de abril de 2026. */
export function cicloEnCurso(localidadId = LOCALIDAD_DE_REPARTOS): Ciclo {
  const ciclo = Ciclo.crear(Identificador.desde(operadorDeRepartos.empresaId), {
    codigo: 'C-1',
    nombre: 'Maíz de primera',
    localidadId,
    clase: 'anual',
    cultivoId: crypto.randomUUID(),
    variedadId: null,
    destinoId: null,
    plantacionId: null,
    asociadoACicloId: null,
    divididoDeCicloId: null,
    fechaDeSiembraPlaneada: '2026-04-01',
    fechaDeCosechaEsperada: null,
    produccionEsperada: null,
    observaciones: null,
    parcelas: [
      {
        parcelaId: PARCELA,
        areaSembradaCentesimas: 500_000,
        cantidadOriginal: null,
        unidadOriginal: null,
        varasPorLadoDeCuerda: null,
        factorDeOcupacion: '1',
      },
    ],
  });
  ciclo.ponerEnCurso();
  return ciclo;
}

/**
 * Todo lo que necesitan las pruebas de los repartos, en memoria: una finca de 10 000 m² útiles con un ciclo de 5 000
 * sembrado el mes completo (abril, 30 días) y mil quetzales en la bolsa.
 */
export function armarRepartos() {
  const ciclo = cicloEnCurso();
  const repartos = new RepartosEnMemoria();
  const auxiliar = new AuxiliarEnMemoria();
  const auditoria = new AuditoriaEnMemoria();
  const publicador = new PublicadorEventosEnMemoria();
  const bolsa = new BolsaFija(100_000);
  const fechas = new FechasAbiertasFijas();
  const configuracion = new ConfiguracionDeRepartoFija();
  const ciclosEnMarcha = new CiclosEnMarchaFijos([
    {
      cicloId: ciclo.id.valor,
      codigo: 'C-1',
      asociadoACicloId: null,
      fechaDeSiembra: '2026-04-01',
      parcelas: [{ parcelaId: PARCELA, areaSembradaM2: '5000.00', factorDeOcupacion: '1' }],
    },
  ]);
  const jornalesRepetidos = new JornalesRepetidosFijos();
  const dependencias: DependenciasDeRepartos = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria,
    reloj: { hoy: async () => '2026-06-10' },
    publicadorDeEventos: publicador,
    ciclos: new CiclosEnMemoria([ciclo]),
    auxiliar,
    repositorio: repartos,
    consultas: repartos,
    bolsa,
    jornalesRepetidos,
    ciclosParaRepartir: ciclosEnMarcha,
    superficie: new SuperficieUtilFija(1_000_000),
    configuracion,
    fechas,
    referencias: new ReferenciasDeAsignacionesEnMemoria([RUBRO_DE_REPARTOS], [LOCALIDAD_DE_REPARTOS]),
  };
  const dobles = { ciclo, repartos, auxiliar, auditoria, publicador, bolsa, fechas, configuracion };
  return { ...dobles, jornalesRepetidos, dependencias };
}
