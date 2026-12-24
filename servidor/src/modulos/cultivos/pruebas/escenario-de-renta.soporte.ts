import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import {
  AuditoriaEnMemoria,
  CorrelativosEnMemoria,
  PublicadorEventosEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../core/compartido/pruebas/dobles-compartidos.js';
import type { ContratoDeRenta } from '../../core/contratos/parcelas.contratos.js';
import { Ciclo } from '../dominio/ciclo.js';
import {
  AsignacionesEnMemoria,
  ContadorFijo,
  FechasAbiertasFijas,
  OrigenesEnMemoria,
  PorAsignarFijo,
  ReferenciasDeAsignacionesEnMemoria,
} from './dobles-de-asignaciones.js';
import { ConfiguracionDeAsignacionesFija, FechaDeInicioContableFija } from './dobles-de-aviso-de-inicio.soporte.js';
import { AuxiliarEnMemoria, CiclosEnMemoria, FechaDeInicioFija } from './dobles-de-labores.js';
import { conCubiertasDe, RentasDelCicloEnMemoria } from './dobles-de-rentas-del-cierre.js';
import { ConfiguracionDeRentaFija, CosechadoFijo } from './dobles-de-renta.soporte.js';
import { BolsaFija } from './dobles-de-repartos.js';
import type { SolicitudDeRentaEnEspecie, VistaDeAsignaciones } from '../aplicacion/dto/asignacion.dto.js';
import type { ContratosDeRenta } from '../aplicacion/puertos/renta-en-especie.js';
import type { DependenciasDeRentaEnEspecie } from '../aplicacion/casos-uso/asignaciones/preparar-renta-en-especie.js';

export const operador = operadorDePrueba();
export const RUBRO = '00000000-0000-4000-8000-0000000000b1';
export const ARTICULO = '00000000-0000-4000-8000-0000000000a1';
export const CONTRATO = '00000000-0000-4000-8000-0000000000c1';
export const LOCALIDAD = '00000000-0000-4000-8000-0000000000f1';
export const PARCELA = '00000000-0000-4000-8000-0000000000e1';
export const TODO: VistaDeAsignaciones = {
  verCostos: true,
  libro: 'permitido',
  bancos: 'permitido',
  contratos: 'permitido',
};

export class ContratosFijos implements ContratosDeRenta {
  constructor(public contrato: ContratoDeRenta | null) {}

  async obtener(_operador: unknown, _contratoId: string, parcelaIds: string[] = []): Promise<ContratoDeRenta> {
    if (!this.contrato) throw new RecursoNoEncontrado('El contrato');
    return conCubiertasDe(this.contrato, parcelaIds);
  }

  async enEspecieDeParcelas(): Promise<ContratoDeRenta[]> {
    return this.contrato ? [this.contrato] : [];
  }

  async deDivisiones() {
    return [];
  }
}

export const contratoEnEspecie = (): ContratoDeRenta => ({
  contratoId: CONTRATO,
  numero: 1,
  localidadId: LOCALIDAD,
  lado: 'recibido',
  contraparteTerceroId: 'tercero-arrendador',
  clase: 'arrendamiento',
  estado: 'vigente',
  formaDeRenta: 'especie_cantidad',
  periodicidad: 'mensual',
  producto: 'maíz',
  unidadDeEspecie: 'quintal',
  articuloId: null,
  unidadDeEspecieId: null,
  cantidadPorPeriodo: '10',
  porcentajeDeCosecha: null,
  fechaDeInicio: '2026-01-01',
  fechaDeFin: '2026-12-31',
  prorrogaAutomatica: false,
  fechaDeTerminacion: null,
  contraparte: 'Juan Pérez',
  parcelaIds: [PARCELA],
  cubiertas: [{ parcelaId: PARCELA, desde: '2026-01-01', hasta: null }],
  divisiones: [],
});

export function cicloNuevo(): Ciclo {
  return Ciclo.crear(Identificador.desde(operador.empresaId), {
    codigo: 'C-1',
    nombre: 'Maíz de primera',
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
    produccionEsperada: null,
    observaciones: null,
    parcelas: [
      {
        parcelaId: PARCELA,
        areaSembradaCentesimas: 10000,
        cantidadOriginal: null,
        unidadOriginal: null,
        varasPorLadoDeCuerda: null,
        factorDeOcupacion: '1',
      },
    ],
  });
}

/** Todo lo que arma una prueba de la renta en especie: el ciclo, los dobles y las dependencias del caso de uso. */
export function armarEscenario() {
  const ciclo = cicloNuevo();
  const asignaciones = new AsignacionesEnMemoria();
  asignaciones.ciclosConocidos.push(ciclo);
  const auxiliar = new AuxiliarEnMemoria();
  const auditoria = new AuditoriaEnMemoria();
  const publicador = new PublicadorEventosEnMemoria();
  const contratos = new ContratosFijos(contratoEnEspecie());
  const dependencias: DependenciasDeRentaEnEspecie = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria,
    reloj: { hoy: async () => '2026-06-01' },
    correlativos: new CorrelativosEnMemoria(true),
    publicadorDeEventos: publicador,
    ciclos: new CiclosEnMemoria([ciclo]),
    auxiliar,
    repositorio: asignaciones,
    consultas: asignaciones,
    origenes: new OrigenesEnMemoria([], asignaciones),
    porAsignar: new PorAsignarFijo(),
    contador: new ContadorFijo(),
    fechas: new FechasAbiertasFijas(),
    fechaDeInicio: new FechaDeInicioFija(),
    fechaDeInicioContable: new FechaDeInicioContableFija(null),
    configuracionDeAvisos: new ConfiguracionDeAsignacionesFija(),
    referencias: new ReferenciasDeAsignacionesEnMemoria([RUBRO], [LOCALIDAD], [ARTICULO]),
    contratos,
    cosechado: Object.assign(new CosechadoFijo(), { articulo: ARTICULO }),
    rentas: new RentasDelCicloEnMemoria(),
    configuracion: new ConfiguracionDeRentaFija(),
    bolsa: new BolsaFija(),
  };
  return { ciclo, asignaciones, auxiliar, auditoria, publicador, contratos, dependencias };
}

/** La solicitud de renta de mayo de 2026 sobre el ciclo, con lo que se cambie. */
export const solicitudDeRenta = (
  cicloId: string,
  cambios: Partial<SolicitudDeRentaEnEspecie> = {},
): SolicitudDeRentaEnEspecie => ({
  contratoId: CONTRATO,
  cicloId,
  localidadId: null,
  rubroId: RUBRO,
  mes: '2026-05-17',
  cantidad: '10',
  articuloId: ARTICULO,
  valorUnitario: '250.50',
  observaciones: null,
  ...cambios,
});
