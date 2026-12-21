import { bd } from '../modulos/core/base-datos/conexion.js';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import { UnidadDeTrabajoPostgres } from '../modulos/core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PoliticaContable } from '../modulos/planilla/aplicacion/puertos/puertos-de-provisiones.js';
import type { LineaParaElEvento } from '../modulos/planilla/dominio/eventos-de-planilla.js';
import type { TipoDeProvision } from '../modulos/planilla/dominio/provisiones/movimiento-de-provision.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { CuentaDePrueba } from './soporte/escenarios.js';
import { crearPlanillaDeLaSemana, prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { RepositorioDeProvisionesDrizzle } from '../modulos/planilla/infraestructura/persistencia/repositorio-de-provisiones.drizzle.js';

export const unidad = new UnidadDeTrabajoPostgres(bd);
export const repositorio = new RepositorioDeProvisionesDrizzle();

/** El operador (soporte) con el que las pruebas corren casos de uso y repositorios dentro de la empresa. */
export async function operadorDe(cuenta: CuentaDePrueba): Promise<Operador> {
  const [soporte] = await comoPropietario<{ id: string }>('select id from core.usuarios where es_superacceso', []);
  return {
    empresaId: cuenta.empresaId,
    cuentaId: cuenta.cuentaId,
    usuarioId: soporte!.id,
    esSuperacceso: true,
    recursosAlcanceTotal: ['empresas.localidades', 'planilla.grupos-de-pago'],
  };
}

export const POLITICA: PoliticaContable = {
  detalleDeProvisiones: 'por_trabajador',
  detalleDeSueldosPorPagar: 'por_trabajador',
  registrarProvisiones: true,
  especieConIva: 'no',
  ventajaEconomica: 'no_asentar',
  separarNoDeducibles: false,
  liberacionEnProduccion: 'recuperacion',
  indemnizacionEnTodaTerminacion: false,
};

/** Un trabajador nuevo con su relación; cada prueba trabaja con el suyo para no mezclar saldos. */
export interface Persona {
  escenario: EscenarioDePlanilla;
  relacionId: string;
  trabajadorId: string;
  /** Un contador para pedir una planilla distinta cada vez. */
  siguiente: () => Promise<string>;
}

export async function nuevaPersona(cuenta: CuentaDePrueba): Promise<Persona> {
  const escenario = await prepararPlanilla(cuenta);
  let semana = 0;
  return {
    escenario,
    relacionId: escenario.relacionId,
    trabajadorId: escenario.trabajadorId,
    siguiente: async () => (await crearPlanillaDeLaSemana(cuenta, escenario, semana++)).id,
  };
}

/** El saldo inicial de la carga (PL-13) de una relación, como dueño de la base. */
export async function saldoInicial(
  cuenta: CuentaDePrueba,
  persona: Persona,
  datos: { corte: string; pendiente?: { aguinaldo?: number; bono_14?: number } } & Partial<
    Record<TipoDeProvision, number>
  >,
): Promise<void> {
  const centavos = (tipo: TipoDeProvision) => ((datos[tipo] ?? 0) / 100).toFixed(2);
  const { escenario } = persona;
  await comoPropietario(
    `insert into planilla.saldos_iniciales (empresa_id, trabajador_id, relacion_id, localidad_id, grupo_de_pago_id,
        fecha_de_corte, provision_aguinaldo, provision_bono14, provision_vacaciones, provision_indemnizacion,
        aguinaldo_pendiente_periodo_anterior, bono14_pendiente_periodo_anterior)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
    [
      cuenta.empresaId,
      persona.trabajadorId,
      persona.relacionId,
      escenario.localidadId,
      escenario.grupoDePagoId,
      datos.corte,
      centavos('aguinaldo'),
      centavos('bono_14'),
      centavos('vacaciones'),
      centavos('indemnizacion'),
      ((datos.pendiente?.aguinaldo ?? 0) / 100).toFixed(2),
      ((datos.pendiente?.bono_14 ?? 0) / 100).toFixed(2),
    ],
  );
}

/** Un movimiento de provisión escrito a mano (como lo dejaría una planilla aprobada) para armar un escenario. */
export async function movimiento(
  cuenta: CuentaDePrueba,
  datos: {
    planillaId: string;
    relacionId: string;
    tipo: TipoDeProvision;
    clase: 'devengo' | 'cargo' | 'liberacion';
    centavos: number;
    fecha: string;
    reversa?: boolean;
    contable?: boolean;
  },
): Promise<void> {
  await comoPropietario(
    `insert into planilla.movimientos_de_provision (empresa_id, planilla_id, relacion_id, tipo, clase, monto, fecha, reversa, contable)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      cuenta.empresaId,
      datos.planillaId,
      datos.relacionId,
      datos.tipo,
      datos.clase,
      (datos.centavos / 100).toFixed(2),
      datos.fecha,
      datos.reversa ?? false,
      datos.contable ?? true,
    ],
  );
}

/** Los doce devengos de aguinaldo (diciembre a noviembre) de Q250 al mes: Q3,000 del período 2025-12-01 a 2026-11-30. */
export async function devengosDelAnio(cuenta: CuentaDePrueba, persona: Persona): Promise<string> {
  const planillaId = await persona.siguiente();
  const fechas = ['2025-12-31', '2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30', '2026-05-31'].concat([
    '2026-06-30',
    '2026-07-31',
    '2026-08-31',
    '2026-09-30',
    '2026-10-31',
    '2026-11-30',
  ]);
  for (const fecha of fechas) {
    const { relacionId } = persona;
    await movimiento(cuenta, { planillaId, relacionId, tipo: 'aguinaldo', clase: 'devengo', centavos: 25_000, fecha });
  }
  return planillaId;
}

/** Una línea de ingreso que paga una provisión (aguinaldo, Bono 14, vacaciones o indemnización), para el provisionador. */
export function lineaDePago(
  persona: Persona,
  datos: { naturaleza: LineaParaElEvento['naturaleza']; centavos: number },
): LineaParaElEvento {
  return {
    trabajadorId: persona.trabajadorId,
    terceroId: persona.escenario.terceroId,
    relacionId: persona.relacionId,
    cotizaIgss: true,
    conceptoId: persona.escenario.conceptos.bono,
    tipo: 'ingreso',
    naturaleza: datos.naturaleza,
    destino: 'administracion',
    localidadId: persona.escenario.localidadId,
    monto: datos.centavos,
    beneficiarioTerceroId: null,
    descuentoId: null,
    claseDeDescuento: null,
  };
}

/** Una línea de provisión del mes (la que devenga aguinaldo, Bono 14, vacaciones o indemnización) de la persona. */
export function lineaDeProvision(
  persona: Persona,
  datos: { naturaleza: 'provision_aguinaldo' | 'provision_bono_14'; centavos: number },
): LineaParaElEvento {
  return { ...lineaDePago(persona, { naturaleza: datos.naturaleza, centavos: datos.centavos }), tipo: 'provision' };
}

/** Un devengo de Q250 por cada fecha, como los dejaría una planilla aprobada por mes. */
export async function devengarAlMes(
  cuenta: CuentaDePrueba,
  persona: Persona,
  datos: { tipo: 'aguinaldo' | 'bono_14'; fechas: readonly string[]; centavos?: number },
): Promise<void> {
  const planillaId = await persona.siguiente();
  const { relacionId } = persona;
  for (const fecha of datos.fechas) {
    const centavos = datos.centavos ?? 25_000;
    await movimiento(cuenta, { planillaId, relacionId, tipo: datos.tipo, clase: 'devengo', centavos, fecha });
  }
}
