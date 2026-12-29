import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { documentoSugerido } from '../../../dominio/intereses/documento-de-interes.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import type { InteresDeLaNota } from '../../puertos/puertos-de-notas-de-venta.js';
import { tienePermiso } from '../../tiene-permiso.js';
import { estanEncendidos } from '../intereses/dependencias-de-intereses.js';
import { interesDeLosCargos, type InteresDelCargo } from '../intereses/interes-de-los-cargos.js';
import type { DependenciasDeNotasDeVenta } from './dependencias.js';
import type { SituacionDeLaVenta } from './situacion.js';

export const PERMISO_DE_DOCUMENTAR_INTERESES = 'cuentas-por-cobrar.intereses.documentar';

export interface ConsultaDeInteres {
  situacion: SituacionDeLaVenta;
  asignaciones: AsignacionesDelUsuario;
  hoy: string;
}

export interface InteresCobrable {
  pendienteCentavos: number;
  /** Lo que se anota como cobrado al certificarse la nota. */
  calculo: InteresDeLaNota;
}

/** El interés pendiente del cargo de la venta, si quien pregunta lo documenta y está encendido. */
async function pendienteDeLaVenta(
  { intereses: repositorios }: DependenciasDeNotasDeVenta,
  { situacion, asignaciones, hoy }: ConsultaDeInteres,
): Promise<InteresDelCargo | null> {
  const { cargoId, clienteId } = situacion.venta;
  if (!cargoId || !clienteId || !tienePermiso(asignaciones, PERMISO_DE_DOCUMENTAR_INTERESES)) return null;
  if (!(await estanEncendidos(repositorios.activaciones))) return null;
  const todos = await interesDeLosCargos(repositorios, { clienteId, hasta: hoy });
  return todos.find((uno) => uno.cargo.id === cargoId && uno.pendienteCentavos > 0) ?? null;
}

/**
 * El interés de la venta que hoy se puede cobrar con nota de débito (una sola factura, dentro de los dos meses y en un
 * régimen que la admite); `null` si no hay, está apagado o quien pregunta no lo documenta.
 */
export async function interesCobrableDe(
  dependencias: DependenciasDeNotasDeVenta,
  operador: Operador,
  consulta: ConsultaDeInteres,
): Promise<InteresCobrable | null> {
  const interes = await pendienteDeLaVenta(dependencias, consulta);
  if (!interes) return null;
  const { hoy } = consulta;
  const { pequeno } = await dependencias.intereses.regimen.de(operador.empresaId, hoy);
  const { id: cargoId, emision, deControl } = interes.cargo;
  if (documentoSugerido([{ id: cargoId, emision, deControl }], { fecha: hoy, pequeno }) !== 'nota_de_debito') {
    return null;
  }
  const { calculo, pacto } = interes;
  return {
    pendienteCentavos: interes.pendienteCentavos,
    calculo: {
      ...{ cargoId, desde: calculo.desde ?? hoy, capitalCentavos: calculo.capitalPendienteCentavos },
      ...{ dias: calculo.dias, tasaAnual: pacto.tasaAnual },
    },
  };
}
