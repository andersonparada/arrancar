/** Lo que se configura antes de cargar: la empresa (soporte), los datos patronales y los accesos de cada usuario. */
import type { ClienteDeDemo } from '../cliente.js';
import { BONIFICACION_DIARIA, FACTORES, TARIFA_DE_CULTIVOS, TOPE_DEL_COBRO_DIRECTO } from './datos.js';
import type { ActoresDeLaFinca } from './finca.js';

const MOTIVO = 'Datos de la finca de demostración';
export const MOTIVO_SIN_IRTRA = 'Actividad agrícola, no afecta al impuesto de recreación';
export const MOTIVO_SIN_INTECAP =
  'Menos de 10 trabajadores permanentes, es decir, con más de un año sin interrupción (Decreto 17-72, art. 28)';

const VARIABLES: readonly [clave: string, valor: number | string, motivo: string][] = [
  // Pequeño contribuyente: no deduce la reserva.
  ['planilla.provisiones.indemnizacion', 'ninguna', MOTIVO],
  ['cultivos.jornales.tarifa_diaria', TARIFA_DE_CULTIVOS / 100, MOTIVO],
  ['cultivos.jornales.bonificacion_diaria', BONIFICACION_DIARIA / 100, MOTIVO],
  ['cultivos.jornales.factor_de_prestaciones', FACTORES.prestaciones / 100, MOTIVO],
  ['cultivos.jornales.factor_de_cuotas_patronales', FACTORES.patronales / 100, MOTIVO],
  [
    'cuentas-por-cobrar.cobros.tope_directo',
    TOPE_DEL_COBRO_DIRECTO / 100,
    'Cubre la venta diaria; lo mayor lo autoriza otra persona',
  ],
];

/** La configuración de la empresa solo la cambia soporte (`configuracion.gestionar`). */
export async function configurarLaEmpresa(
  soporte: ClienteDeDemo,
  { empresaId, origenDesde }: { empresaId: string; origenDesde: string },
): Promise<void> {
  await soporte.put('/api/sesion/empresa-activa', { empresaId });
  const jornales = [
    ['cultivos.jornales.origen', 'planilla', MOTIVO],
    ['cultivos.jornales.origen_desde', origenDesde, MOTIVO],
  ] as const;
  for (const [clave, valor, motivo] of [...VARIABLES, ...jornales]) {
    await soporte.put(`/api/configuracion/${clave}`, { nivel: 'empresa', valor, motivo });
  }
}

export async function registrarDatosPatronales(duena: ClienteDeDemo): Promise<void> {
  await duena.put('/api/planilla/datos-patronales', {
    estadoDeInscripcion: 'inscrita',
    numeroPatronal: '99999',
    fechaDeInscripcion: '2026-05-04',
    aplicaIrtra: false,
    motivoSinIrtra: MOTIVO_SIN_IRTRA,
    aplicaIntecap: false,
    motivoSinIntecap: MOTIVO_SIN_INTECAP,
    actividadPredeterminada: 'agricola',
  });
}

const usuarioDe = async (cliente: ClienteDeDemo): Promise<string> =>
  (await cliente.get<{ usuario: { id: string } }>('/api/sesion')).usuario.id;

export interface LoAsignable {
  localidadId: string;
  grupoDePagoId: string;
  bodegaId: string;
  cajaDirectaId: string;
}

/** La finca y el grupo de quien anota la cuadrilla y de la oficina; a esta, además, la bodega y la caja. */
export async function asignarAccesos(actores: ActoresDeLaFinca, asignable: LoAsignable): Promise<void> {
  const { duena, oficina, caporal } = actores;
  const { localidadId, grupoDePagoId, bodegaId, cajaDirectaId } = asignable;
  for (const cliente of [oficina, caporal]) {
    const usuario = await usuarioDe(cliente);
    await duena.put(`/api/empresas/localidades/accesos/${usuario}`, { localidadIds: [localidadId] });
    await duena.put(`/api/planilla/grupos-de-pago/accesos/${usuario}`, { grupoIds: [grupoDePagoId] });
  }
  const usuario = await usuarioDe(oficina);
  await duena.put(`/api/inventarios/bodegas/accesos/${usuario}`, { bodegaIds: [bodegaId] });
  await duena.put(`/api/cuentas-por-cobrar/cajas/accesos/${usuario}`, { cajaIds: [cajaDirectaId] });
}
