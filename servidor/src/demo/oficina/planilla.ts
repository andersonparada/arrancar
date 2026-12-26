/** El personal de A y su planilla mensual: la auxiliar registra y calcula; la contadora aprueba y paga. */
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import { crear, q } from '../comunes.js';
import { dpiDeDemo, personaDeDemo } from '../identidades.js';
import type { ClienteDeDemo } from '../cliente.js';
import { SUELDOS_DE_A } from './datos.js';
import type { ActoresDeLaOficina, Libros } from './empresa.js';
import { ultimoHabil, type MesDeLaOficina } from './plan.js';

export const RUTA_DE_PLANILLAS = '/api/planilla/planillas';
const MOTIVO = 'Datos de la oficina de demostración';
const PRIMERA_PERSONA = 86;
const PUESTOS = ['Asistente de mantenimiento', 'Supervisor de mantenimiento'];

export interface Personal {
  grupoDePagoId: string;
  trabajadores: string[];
}

/** Lo que la configura soporte y los datos patronales: A no es agrícola, así que paga IRTRA e INTECAP. */
export async function configurarPlanilla({ contadora, id }: Libros, soporte: ClienteDeDemo): Promise<void> {
  await soporte.put('/api/sesion/empresa-activa', { empresaId: id });
  await soporte.put('/api/configuracion/planilla.provisiones.indemnizacion', {
    ...{ nivel: 'empresa', valor: 'ninguna', motivo: MOTIVO },
  });
  await contadora.put('/api/planilla/datos-patronales', {
    ...{ estadoDeInscripcion: 'inscrita', numeroPatronal: '99998', fechaDeInscripcion: '2026-08-03' },
    ...{ aplicaIrtra: true, aplicaIntecap: true, actividadPredeterminada: 'no_agricola' },
  });
}

async function lugar(libros: Libros): Promise<{ localidadId: string; grupoDePagoId: string }> {
  const { contadora, plan } = libros;
  const tipos = await contadora.get<{ id: string }[]>('/api/empresas/tipos-de-localidad');
  const localidadId = await crear(contadora, '/api/empresas/localidades', {
    ...{ codigo: 'CHQ', nombre: 'Chiquimula', tipoId: tipos[0]!.id, activo: true },
    ...{ codigoEstablecimientoSat: null, nombreComercialSat: null, direccion: 'Chiquimula, Chiquimula' },
    ...{ departamentoCodigo: '20', municipioCodigo: '01' },
  });
  await contadora.post('/api/planilla/fiestas-locales', {
    ...{ localidadId, nombre: 'Virgen del Tránsito', repeticion: 'anual', mes: 8, dia: 15 },
  });
  const grupoDePagoId = await crear(contadora, '/api/planilla/grupos-de-pago', {
    ...{ codigo: 'MEN', nombre: 'Mensual de la oficina', periodicidad: 'mensual', localidadId },
    fechaAncla: plan.fechaDeInicio,
  });
  return { localidadId, grupoDePagoId };
}

async function darAcceso(actores: ActoresDeLaOficina, lugarDe: { localidadId: string; grupoDePagoId: string }) {
  const { contadora, auxiliar } = actores;
  const { usuario } = await auxiliar.get<{ usuario: { id: string } }>('/api/sesion');
  await contadora.put(`/api/empresas/localidades/accesos/${usuario.id}`, { localidadIds: [lugarDe.localidadId] });
  await contadora.put(`/api/planilla/grupos-de-pago/accesos/${usuario.id}`, { grupoIds: [lugarDe.grupoDePagoId] });
}

const puesto = (contadora: ClienteDeDemo, nombre: string, sueldo: number): Promise<string> =>
  crear(contadora, '/api/planilla/puestos', {
    ...{ nombre, actividad: 'no_agricola', tipoDePago: 'sueldo', periodicidad: 'mensual' },
    ...{ salarioBase: q(sueldo), unidadDelSalario: 'mes', jornada: 'diurna' },
    ...{ destinoDelCosto: 'administracion', claseDeTrabajo: 'intelectual', naturalezaDeLaLabor: 'permanente' },
  });

async function ficha(auxiliar: ClienteDeDemo, n: number, condicion: object & { fechaDeInicio: string }) {
  const terceroId = await crear(auxiliar, '/api/terceros', {
    ...{ tipo: 'individual', ...personaDeDemo(PRIMERA_PERSONA + n), dpi: dpiDeDemo(20 + n), confirmarDuplicado: true },
  });
  const { fechaDeInicio, ...resto } = condicion;
  const alta = await auxiliar.post<{ trabajador: { id: string } }>('/api/planilla/trabajadores', {
    trabajador: {
      ...{ terceroId, sexo: n === 0 ? 'F' : 'M', fechaDeNacimiento: '1990-05-10', afiliadoIgss: true },
      ...{ numeroDeAfiliacion: `99998${String(n + 1).padStart(4, '0')}`, formaDePago: 'efectivo' },
      ...{ vecindadDepartamentoCodigo: '20', vecindadMunicipioCodigo: '01' },
    },
    relacion: {
      ...{ fechaDeInicio, tipoDeContrato: 'indefinido', contratoEscrito: true },
      fechaDeCelebracion: fechaDeInicio,
    },
    condicion: resto,
  });
  return alta.trabajador.id;
}

export async function contratar(libros: Libros, actores: ActoresDeLaOficina): Promise<Personal> {
  const donde = await lugar(libros);
  await darAcceso(actores, donde);
  const trabajadores: string[] = [];
  for (const [n, sueldo] of SUELDOS_DE_A.entries()) {
    const puestoId = await puesto(libros.contadora, PUESTOS[n]!, sueldo);
    const condicion = { puestoId, ...donde, fechaDeInicio: libros.plan.fechaDeInicio };
    trabajadores.push(await ficha(actores.auxiliar, n, condicion));
  }
  return { grupoDePagoId: donde.grupoDePagoId, trabajadores };
}

interface Recibo {
  id: string;
  neto: string;
}

/** La contadora saca el efectivo, lo entrega contra firma y liquida el retiro. */
export async function aprobarYPagar(libros: Libros, planillaId: string, fecha: string): Promise<void> {
  const { contadora, cuentaBancariaId } = libros;
  await contadora.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, {
    motivoDiasSinAnotar: 'Semana de ejemplo: no se anotaron todos los días',
  });
  const recibos = await contadora.get<Recibo[]>(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`);
  const total = recibos.reduce((suma, { neto }) => suma + aCentavos(neto), 0);
  const { usuario } = await contadora.get<{ usuario: { id: string } }>('/api/sesion');
  const retiro = await contadora.post<{ id: string }>('/api/planilla/retiros', {
    ...{ forma: 'nota_de_debito', cuentaBancariaId, monto: q(total), fecha },
    ...{ custodioUsuarioId: usuario.id, referencia: `Planilla del ${fecha}` },
  });
  const reciboIds = recibos.map(({ id }) => id);
  const pago = await contadora.post<{ id: string }>(`/api/planilla/retiros/${retiro.id}/repartir`, {
    ...{ reciboIds, fecha },
  });
  await contadora.post(`/api/planilla/pagos/${pago.id}/entregas`, {
    entregas: reciboIds.map((reciboId) => ({ reciboId, constancia: 'firma' })),
  });
  await contadora.post(`/api/planilla/retiros/${retiro.id}/liquidar`, { devuelto: '0.00', faltante: '0.00', fecha });
}

/** La planilla del mes: la calcula la auxiliar. Devuelve su identificador. */
export async function planillaDelMes(libros: Libros, personal: Personal, mes: MesDeLaOficina): Promise<string> {
  const { registra } = libros;
  const fechaDePago = ultimoHabil(mes);
  const id = await crear(registra, RUTA_DE_PLANILLAS, {
    ...{ grupoDePagoId: personal.grupoDePagoId, desde: mes.desde, hasta: mes.hasta, fechaDePago },
  });
  await registra.post(`${RUTA_DE_PLANILLAS}/${id}/calcular`, {});
  await aprobarYPagar(libros, id, fechaDePago);
  return id;
}
