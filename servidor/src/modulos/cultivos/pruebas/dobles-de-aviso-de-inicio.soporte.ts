import { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { ConfiguracionDeAsignaciones, FechaDeInicioContable } from '../aplicacion/puertos/asignaciones.js';
import { Ciclo } from '../dominio/ciclo.js';

/** La fecha de inicio de la contabilidad que Contabilidad respondería; `null` si está apagada o sin inicio. */
export class FechaDeInicioContableFija implements FechaDeInicioContable {
  constructor(private readonly fecha: string | null) {}

  async obtener(): Promise<string | null> {
    return this.fecha;
  }
}

/** La configuración de avisos de asignaciones: encendida por omisión, como en el predeterminado. */
export class ConfiguracionDeAsignacionesFija implements ConfiguracionDeAsignaciones {
  constructor(private readonly avisar = true) {}

  async avisarOrigenAnteriorAlInicio(): Promise<boolean> {
    return this.avisar;
  }
}

/** Un ciclo anual de maíz con una parcela, sembrado el 2026-05-01. */
export function cicloDeAsignaciones(empresaId: string): Ciclo {
  return Ciclo.crear(Identificador.desde(empresaId), {
    codigo: 'C-1',
    nombre: 'Maíz de primera',
    localidadId: crypto.randomUUID(),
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
        parcelaId: crypto.randomUUID(),
        areaSembradaCentesimas: 10000,
        cantidadOriginal: null,
        unidadOriginal: null,
        varasPorLadoDeCuerda: null,
        factorDeOcupacion: '1',
      },
    ],
  });
}
