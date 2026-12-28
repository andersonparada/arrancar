import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { ConceptoDeCalculo } from '../dominio/calculo/entrada.js';
import { CalculadorDePrestacionAnual } from './calculador-de-prestacion-anual.js';
import { CalculoDeLasPersonas } from './prestacion-anual/calculo-de-las-personas.js';
import type { RelacionDePrestacion } from './prestacion-anual/puertos.js';
import type { PlanillaParaLeer } from './puertos/puertos-de-calculo.js';
import type { ConsultaDeSaldos, SaldoDeProvision } from './puertos/puertos-de-provisiones.js';
import type { HistorialDeLaPersona } from './puertos/puertos-de-finiquito.js';

export const OPERADOR = { empresaId: 'empresa', cuentaId: 'cuenta', usuarioId: 'usuario' } as unknown as Operador;

export const PLANILLA: PlanillaParaLeer = {
  planillaId: 'planilla',
  grupoDePagoId: 'grupo',
  tipo: 'bono_14',
  periodoDePrestacion: '2026-07-01',
  desde: '2027-07-09',
  hasta: '2027-07-09',
};

const CIFRAS: Record<string, string> = {
  aguinaldo_pct: '100.0000',
  bono_14_pct: '100.0000',
  vacaciones_dias_por_anio: '15.0000',
  finiquito_periodos_anteriores_max: '2.0000',
  vacaciones_meses_promedio_agricola: '3',
  vacaciones_meses_promedio_general: '12',
  igss_laboral_pct: '4.8300',
  igss_patronal_pct: '10.6700',
  irtra_pct: '1.0000',
  intecap_pct: '1.0000',
};

const BONO_14 = {
  id: 'concepto-bono',
  codigo: 'BONO_14',
  nombre: 'Bono 14',
  claveDeSistema: 'bono_14',
  tipo: 'ingreso',
  naturaleza: 'bono_14',
  formaDeCalculo: 'monto_fijo',
  afectaciones: {},
  ordenEnRecibo: 1,
} as unknown as ConceptoDeCalculo;

export interface PersonaDeLaPrueba {
  id: string;
  relacion?: Partial<RelacionDePrestacion>;
  historial?: Partial<HistorialDeLaPersona>;
}

const relacionDe = ({ id, relacion }: PersonaDeLaPrueba): RelacionDePrestacion =>
  ({
    trabajadorId: id,
    relacionId: `relacion-${id}`,
    grupoDePagoId: 'grupo',
    fechaDeInicio: '2027-01-04',
    antiguedadDesde: '2027-01-04',
    fechaDeFin: '2027-06-30',
    fechaDeFinReal: null,
    tipoDePago: 'jornal',
    unidadDelSalario: 'dia',
    salarioBase: 12_636,
    actividad: 'agricola',
    afiliadoIgss: true,
    condiciones: [],
    condicionesDeLaCadena: [],
    cadena: [],
    ...relacion,
  }) as RelacionDePrestacion;

const historialDe = ({ historial }: PersonaDeLaPrueba): HistorialDeLaPersona => ({
  recibos: [],
  pagos: [],
  goces: [],
  provisiones: [],
  ...historial,
});

/** La empresa y las lecturas de una planilla de Bono 14, en memoria. */
export function calculadorDePrueba(
  personas: readonly PersonaDeLaPrueba[],
  opciones: {
    sinOrdinaria?: string[];
    inicio?: string;
    hoy?: string;
    saldos?: SaldoDeProvision[];
    /** Las relaciones de la planilla sin limitar por alcance; sin ellas, las que se ven. */
    todas?: string[];
    consultas?: ConsultaDeSaldos[];
  } = {},
) {
  const relaciones = personas.map(relacionDe);
  const reloj = { hoy: async () => opciones.hoy ?? '2027-07-09' } as never;
  const cifras = { parametro: async (clave: string) => ({ valor: CIFRAS[clave]! }) };
  const calculo = new CalculoDeLasPersonas({
    relaciones: {
      leer: async () => relaciones,
      idsDeTodas: async () => opciones.todas ?? relaciones.map(({ relacionId }) => relacionId),
    },
    historial: { historial: async () => new Map(personas.map((p) => [p.id, historialDe(p)])) },
    saldos: {
      saldos: async (consulta) => {
        opciones.consultas?.push(consulta);
        return opciones.saldos ?? [];
      },
    },
    conceptos: { todos: async () => [BONO_14] },
    politicas: {
      leer: async () => ({
        habilitado: true,
        prestaciones: ['aguinaldo', 'bono_14'],
        empresaAgricola: 'segun_condicion',
        baseDeAguinaldoYBono14: 'max_vigente_o_promedio',
        periodoAnterior: 'ventana_o_historial',
        divisorAnual: 365,
        divisorDelSeptimo: 6,
      }),
    },
    cifras: cifras as never,
    faltantes: {
      sinOrdinariaAprobada: async () => new Set(opciones.sinOrdinaria ?? []),
      conPermisoSinGoce: async () => new Set<string>(),
    },
    cargaInicial: { obtener: async () => ({ fechaDeInicio: opciones.inicio ?? null }) as never },
    politicasContables: { leer: async () => ({ registrarProvisiones: true }) as never },
    reloj,
  });
  return new CalculadorDePrestacionAnual({
    calculo,
    cifras: cifras as never,
    datosPatronales: { obtener: async () => null },
    descuentos: { armar: async () => new Map() },
    politicasDeDescuentos: { alTerminarLaRelacion: async () => ({}), leer: async () => ({}) } as never,
    reloj,
  });
}
