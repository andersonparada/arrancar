import type { AsuetoDePlanilla } from '../asuetos-de-planilla.js';
import type { CondicionDeCalculo, EntradaDeCalculo, NovedadDeCalculo } from './entrada.js';
import { entradaDeEjemplo, novedadDe, tramoDe } from './entrada-de-ejemplo.soporte.js';

/** Los casos de los dictámenes de PL-COM: 2027, actividad no agrícola, departamento de Guatemala y semana de 6 días. */
export const JULIO = { desde: '2027-07-01', hasta: '2027-07-31' };
export const JUNIO = { desde: '2027-06-01', hasta: '2027-06-30' };

export const SOLO_COMISION: CondicionDeCalculo = {
  tipoDePago: 'comision',
  jornada: 'diurna',
  horasSemanales: null,
  actividad: 'no_agricola',
  salarioBase: null,
  unidadDelSalario: null,
};

export const comisionDe = (fecha: string, monto: string, id = `com-${fecha}-${monto}`): NovedadDeCalculo =>
  novedadDe({ id, fecha, clase: 'monto', conceptoId: 'comision', cantidad: null, monto });

export const asuetoDe = (fecha: string): AsuetoDePlanilla => ({
  fecha,
  nombre: 'Asueto',
  medioDia: false,
  aplicaA: 'todos',
  origen: 'ley',
});

/** Un mes de quien cobra solo comisión, con el mínimo mensual de 2027. */
export function entradaDeSoloComision(cambios: Partial<EntradaDeCalculo> = {}): EntradaDeCalculo {
  const periodo = cambios.periodo ?? JULIO;
  return entradaDeEjemplo({
    periodo,
    fechaAncla: '2027-01-04',
    tramos: [tramoDe(periodo, SOLO_COMISION, [])],
    minimoMensual: 432_246,
    minimoDiario: 14_211,
    ...cambios,
  });
}
