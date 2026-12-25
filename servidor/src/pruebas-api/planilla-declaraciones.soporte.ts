import { expect } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { nitValido } from './soporte/escenario-de-documentos.js';
import type { CuentaDePrueba } from './soporte/escenarios.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import { altaDeTrabajador, nuevaPersona, type EscenarioDeTrabajadores } from './planilla-trabajadores.soporte.js';

export const RUTA_DE_DECLARACIONES = '/api/planilla/declaraciones';
export const RUTA_DEL_ISR = '/api/planilla/isr-retenido';
export const MES = '2026-03-01';
/** Lo que se manda al aprobar: el sueldo de la prueba queda bajo el mínimo de ley y pide su motivo. */
export const APROBACION = { motivoBajoMinimo: 'Acuerdo de la empresa para la prueba' };

export const PERMISOS_DE_DECLARACIONES = [
  'planilla.planillas.ver',
  'planilla.grupos-de-pago.ver-todos',
  'empresas.localidades.ver-todas',
  'planilla.montos.ver',
];

async function crear(cuenta: CuentaDePrueba, ruta: string, cuerpo: unknown) {
  const respuesta = await cuenta.propietario.post(ruta, cuerpo);
  if (respuesta.estado !== 201) throw new Error(`${ruta}: ${respuesta.estado} ${JSON.stringify(respuesta.cuerpo)}`);
  return respuesta.cuerpo;
}

/** Deja la empresa inscrita en el IGSS (sin eso nadie cotiza y la declaración no tiene recibos). */
export async function inscribirEnElIgss(cuenta: CuentaDePrueba): Promise<void> {
  const respuesta = await cuenta.propietario.put('/api/planilla/datos-patronales', {
    estadoDeInscripcion: 'inscrita',
    fechaDeTramite: null,
    numeroPatronal: '123456',
    fechaDeInscripcion: '2024-03-01',
    aplicaIrtra: true,
    motivoSinIrtra: null,
    aplicaIntecap: true,
    motivoSinIntecap: null,
    actividadPredeterminada: 'agricola',
    libroDeSalariosAutorizacion: null,
  });
  if (respuesta.estado !== 200) throw new Error(`Patronales: ${respuesta.estado}`);
}

/**
 * Una persona afiliada al IGSS con sueldo mensual de Q4,000 y ISR de Q400, en un grupo mensual nuevo: en marzo da base
 * Q4,000, cuota laboral Q193.20, patronal Q426.80, IRTRA Q40 e INTECAP Q40 (Q700 en total) y Q400 de ISR.
 */
export async function afiliadoConSueldoMensual(
  cuenta: CuentaDePrueba,
  datos: { n: number; numeroDeAfiliacion: string | null; salario?: string },
): Promise<EscenarioDeTrabajadores> {
  const { n, salario = '4000' } = datos;
  const tipos = (await cuenta.propietario.get('/api/empresas/tipos-de-localidad')).cuerpo as Array<{ id: string }>;
  const localidad = await crear(cuenta, '/api/empresas/localidades', {
    codigo: `DEC-${n}`,
    nombre: `Oficina declaraciones ${n}`,
    tipoId: tipos[0]!.id,
    codigoEstablecimientoSat: null,
    nombreComercialSat: null,
    departamentoCodigo: '01',
    municipioCodigo: '01',
    direccion: 'Zona 1',
    activo: true,
  });
  const grupo = await crear(cuenta, '/api/planilla/grupos-de-pago', {
    codigo: `DEC-G${n}`,
    nombre: `Mensual declaraciones ${n}`,
    periodicidad: 'mensual',
    fechaAncla: '2026-01-05',
    localidadId: null,
    activo: true,
  });
  const puesto = await crear(cuenta, '/api/planilla/puestos', {
    nombre: `Secretaria declaraciones ${n}`,
    descripcion: null,
    departamentoId: null,
    actividad: 'no_agricola',
    tipoDePago: 'sueldo',
    periodicidad: 'mensual',
    salarioBase: salario,
    unidadDelSalario: 'mes',
    jornada: 'diurna',
    horasSemanales: null,
    destinoDelCosto: 'administracion',
    claseDeTrabajo: 'intelectual',
    naturalezaDeLaLabor: 'permanente',
  });
  const isr = (
    (await cuenta.propietario.get('/api/planilla/conceptos')).cuerpo as Array<{ id: string; codigo: string }>
  ).find(({ codigo }) => codigo === 'ISR')!;
  const escenario: EscenarioDeTrabajadores = {
    localidadId: localidad.id,
    grupoDePagoId: grupo.id,
    puestoId: puesto.id,
    terceroId: await nuevaPersona(cuenta, { nit: nitValido(`${7500000 + n}`) }),
  };
  const sueldo = puesto.conceptos.map((c: { conceptoId: string; valor: string }) => ({ ...c, consentimientoEn: null }));
  await crear(
    cuenta,
    '/api/planilla/trabajadores',
    altaDeTrabajador(escenario, {
      trabajador: { afiliadoIgss: true, numeroDeAfiliacion: datos.numeroDeAfiliacion, motivoSinIgss: null },
      relacion: { fechaDeInicio: '2026-03-01', tipoDeContrato: 'indefinido', fechaDeFinEstimada: null },
      condicion: {
        conceptos: [...sueldo, { conceptoId: isr.id, valor: '400', cantidad: null, consentimientoEn: null }],
      },
    }),
  );
  return escenario;
}

/** Crea y calcula la planilla de marzo del grupo; con `aprobador` la aprueba. Devuelve su id. */
export async function planillaDeMarzo(
  cuenta: CuentaDePrueba,
  datos: { escenario: EscenarioDeTrabajadores; aprobador?: ClienteApi },
): Promise<string> {
  const planilla = await crear(cuenta, RUTA_DE_PLANILLAS, {
    grupoDePagoId: datos.escenario.grupoDePagoId,
    desde: '2026-03-01',
    hasta: '2026-03-31',
  });
  const calculo = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
  expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
  if (datos.aprobador) {
    const aprobada = await datos.aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, APROBACION);
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  }
  return planilla.id;
}

/** Las entradas de eventos de un registro de Planilla, en orden. */
export const eventosDelRegistro = async (campo: 'declaracionId' | 'pagoId', id: string) =>
  (
    await comoPropietario<{ nombre: string }>(
      `select nombre from core.registro_de_eventos where datos->>'${campo}' = $1 order by numero`,
      [id],
    )
  ).map((fila) => fila.nombre);
