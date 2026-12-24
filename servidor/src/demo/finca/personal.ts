/** El personal de la finca: el grupo semanal, los doce jornaleros, sus siete labores y su cuadrilla. */
import type { ClienteDeDemo } from '../cliente.js';
import { crear } from '../comunes.js';
import { dpiDeDemo, personaDeDemo } from '../identidades.js';
import { JORNAL, PRECIO_DE_LA_CAJA_CORTADA } from './datos.js';
import type { ActoresDeLaFinca, Cuadrilla } from './finca.js';
import type { PlanDeLaFinca } from './plan.js';

export const JORNALEROS = 12;
export const PRIMERA_PERSONA = 60;
const NACIMIENTO = '1990-05-10';

export interface GrupoDeLaFinca {
  grupoDePagoId: string;
  puestoId: string;
}

export interface Lugar {
  plan: PlanDeLaFinca;
  localidadId: string;
}

/** El 8 de diciembre es la fiesta de Zacapa: sin ella la planilla no paga ese asueto. */
async function fiestaLocal(duena: ClienteDeDemo, localidadId: string): Promise<void> {
  await duena.post('/api/planilla/fiestas-locales', {
    ...{ localidadId, nombre: 'Fiesta patronal de Zacapa', repeticion: 'anual', mes: 12, dia: 8 },
  });
}

const grupo = (duena: ClienteDeDemo, { plan, localidadId }: Lugar): Promise<string> =>
  crear(duena, '/api/planilla/grupos-de-pago', {
    ...{ codigo: 'SEM', nombre: 'Semanal de la finca', periodicidad: 'semanal', localidadId },
    fechaAncla: plan.calendario.origenDesde,
  });

const puesto = (duena: ClienteDeDemo): Promise<string> =>
  crear(duena, '/api/planilla/puestos', {
    ...{ nombre: 'Jornalero de campo', actividad: 'agricola', tipoDePago: 'jornal', periodicidad: 'semanal' },
    ...{ salarioBase: (JORNAL / 100).toFixed(2), unidadDelSalario: 'dia', jornada: 'diurna' },
    ...{ destinoDelCosto: 'produccion', claseDeTrabajo: 'manual', naturalezaDeLaLabor: 'permanente' },
  });

async function jornalero(oficina: ClienteDeDemo, n: number, donde: object): Promise<string> {
  const terceroId = await crear(oficina, '/api/terceros', {
    ...{ tipo: 'individual', ...personaDeDemo(PRIMERA_PERSONA + n), dpi: dpiDeDemo(n + 1) },
    confirmarDuplicado: true,
  });
  const { fechaDeInicio, ...condicion } = donde as { fechaDeInicio: string };
  const alta = await oficina.post<{ trabajador: { id: string } }>('/api/planilla/trabajadores', {
    trabajador: {
      ...{ terceroId, sexo: 'M', fechaDeNacimiento: NACIMIENTO, afiliadoIgss: true },
      ...{ numeroDeAfiliacion: `99999${String(n + 1).padStart(4, '0')}`, formaDePago: 'efectivo' },
      ...{ vecindadDepartamentoCodigo: '19', vecindadMunicipioCodigo: '01' },
    },
    relacion: { fechaDeInicio, tipoDeContrato: 'indefinido' },
    condicion,
  });
  return alta.trabajador.id;
}

interface Forma {
  id: string;
}

interface Labor {
  id: string;
  nombre: string;
  formas: Forma[];
}

/** Las que no se pagan por día: el corte, por caja, y el riego, por hora. */
const CON_PRECIO = [
  {
    nombre: 'Corte de papaya',
    forma: { forma: 'destajo', unidad: 'caja' },
    precio: (PRECIO_DE_LA_CAJA_CORTADA / 100).toFixed(2),
  },
  { nombre: 'Riego', forma: { forma: 'hora', usaJornalDeLaPersona: false }, precio: '16' },
];

async function ponerPrecio(actores: Quienes, { labor, desde }: { labor: Labor; desde: string }): Promise<string> {
  const { forma, precio } = CON_PRECIO.find(({ nombre }) => nombre === labor.nombre)!;
  const nueva = await actores.duena.post<{ formas: (Forma & { forma: string })[] }>(
    `/api/planilla/labores/${labor.id}/formas`,
    { ...forma, predeterminada: true },
  );
  const formaDeLaborId = nueva.formas.find((una) => una.forma === forma.forma)!.id;
  await actores.oficina.post('/api/planilla/precios-de-labor', {
    ...{ formaDeLaborId, localidadId: null, precio, vigenteDesde: desde },
    ...{ motivo: 'Precio acordado en la finca', acuerdoFirmadoEn: null },
  });
  return formaDeLaborId;
}

/** Las labores salen de los tipos de Cultivos. */
async function formasDeLasLabores(actores: Quienes, desde: string): Promise<Map<string, string>> {
  const { duena } = actores;
  await duena.post('/api/planilla/labores/traer-de-cultivos', {});
  const labores = await duena.get<Labor[]>('/api/planilla/labores');
  const formas = new Map(labores.flatMap((labor) => labor.formas.map(({ id }) => [labor.nombre, id] as const)));
  for (const { nombre } of CON_PRECIO) {
    const labor = labores.find((una) => una.nombre === nombre)!;
    formas.set(nombre, await ponerPrecio(actores, { labor, desde }));
  }
  return formas;
}

type Quienes = Pick<ActoresDeLaFinca, 'duena' | 'oficina'>;

/** La dueña arma el grupo y las labores. */
export async function prepararElGrupo(duena: ClienteDeDemo, lugar: Lugar): Promise<GrupoDeLaFinca> {
  await fiestaLocal(duena, lugar.localidadId);
  return { grupoDePagoId: await grupo(duena, lugar), puestoId: await puesto(duena) };
}

/** La oficina registra a la gente y sus precios: así la dueña puede aprobar la planilla. */
export async function contratarCuadrilla(
  actores: Quienes,
  lugar: Lugar,
  { grupoDePagoId, puestoId }: GrupoDeLaFinca,
): Promise<Cuadrilla> {
  const { plan, localidadId } = lugar;
  const desde = plan.calendario.origenDesde;
  const donde = { puestoId, grupoDePagoId, localidadId, fechaDeInicio: desde };
  const jornaleros: string[] = [];
  for (let n = 0; n < JORNALEROS; n += 1) jornaleros.push(await jornalero(actores.oficina, n, donde));
  const formas = await formasDeLasLabores(actores, desde);
  const cuadrillaId = await crear(actores.duena, '/api/planilla/cuadrillas', {
    ...{ nombre: 'Cuadrilla de la finca', clase: 'propia', localidadId, grupoDePagoId, puestoId },
    ...{ descripcionDelHecho: 'Trabajo de la finca', vigenteDesde: desde },
  });
  return { cuadrillaId, grupoDePagoId, jornaleros, formas };
}
