import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { CuentaDePrueba } from './soporte/escenarios.js';

let consecutivo = 0;

/** Un DPI con dígito verificador y lugar de nacimiento válidos (departamento 01, municipio 01). */
export function dpiValido(numero: number): string {
  const correlativo = String(numero).padStart(8, '0');
  const suma = [...correlativo].reduce((total, digito, posicion) => total + Number(digito) * (posicion + 2), 0);
  const verificador = suma % 11 === 10 ? 0 : suma % 11;
  return `${correlativo}${verificador}0101`;
}

/**
 * La empresa lleva la reserva para indemnizaciones: el valor de fábrica es «ninguna» (PL-PROV-0) y las cifras de las
 * pruebas la incluyen. Quien mide otra cosa la pone en «ninguna» después.
 */
export async function fijarReservaFiscal({ cuentaId, empresaId }: CuentaDePrueba): Promise<void> {
  await comoPropietario(
    `insert into core.configuraciones (nivel, cuenta_id, empresa_id, clave, valor)
     values ('empresa', $1, $2, 'planilla.provisiones.indemnizacion', '"fiscal"') on conflict do nothing`,
    [cuentaId, empresaId],
  );
}

/** Lo que la mayoría de las pruebas de trabajadores necesita: una localidad, un grupo, un puesto y una persona. */
export interface EscenarioDeTrabajadores {
  localidadId: string;
  grupoDePagoId: string;
  puestoId: string;
  terceroId: string;
}

export async function prepararEscenario(cuenta: CuentaDePrueba): Promise<EscenarioDeTrabajadores> {
  consecutivo += 1;
  await fijarReservaFiscal(cuenta);
  const tipos = (await cuenta.propietario.get('/api/empresas/tipos-de-localidad')).cuerpo as Array<{ id: string }>;
  const localidad = await cuenta.propietario.post('/api/empresas/localidades', {
    codigo: `LOC-${consecutivo}`,
    nombre: `Finca ${consecutivo}`,
    tipoId: tipos[0]!.id,
    codigoEstablecimientoSat: null,
    nombreComercialSat: null,
    departamentoCodigo: '01',
    municipioCodigo: '01',
    direccion: 'Km 10',
    activo: true,
  });
  const grupo = await cuenta.propietario.post('/api/planilla/grupos-de-pago', {
    codigo: `SEM-${consecutivo}`,
    nombre: `Semanal ${consecutivo}`,
    periodicidad: 'semanal',
    fechaAncla: '2026-01-05',
    localidadId: null,
    activo: true,
  });
  const puesto = await cuenta.propietario.post('/api/planilla/puestos', datosDePuesto(consecutivo));
  const persona = await nuevaPersona(cuenta);
  return {
    localidadId: localidad.cuerpo.id,
    grupoDePagoId: grupo.cuerpo.id,
    puestoId: puesto.cuerpo.id,
    terceroId: persona,
  };
}

/** «Cortador de café»: jornal de Q110 al día, obra determinada. */
export const datosDePuesto = (n: number, cambios: Record<string, unknown> = {}) => ({
  nombre: `Cortador ${n}`,
  descripcion: null,
  departamentoId: null,
  actividad: 'agricola',
  tipoDePago: 'jornal',
  periodicidad: 'semanal',
  salarioBase: '110',
  unidadDelSalario: 'dia',
  jornada: 'diurna',
  horasSemanales: null,
  destinoDelCosto: 'produccion',
  claseDeTrabajo: 'manual',
  naturalezaDeLaLabor: 'temporal',
  ...cambios,
});

/** Una persona de Terceros con DPI (única en la cuenta). */
export async function nuevaPersona(cuenta: CuentaDePrueba, extra: Record<string, unknown> = {}): Promise<string> {
  consecutivo += 1;
  const respuesta = await cuenta.propietario.post('/api/terceros', {
    tipo: 'individual',
    nombres: `Persona${consecutivo}`,
    apellidos: 'Prueba',
    dpi: dpiValido(1000 + consecutivo * 7),
    confirmarDuplicado: true,
    ...extra,
  });
  if (respuesta.estado !== 201) throw new Error(`Persona: ${respuesta.estado} ${JSON.stringify(respuesta.cuerpo)}`);
  return respuesta.cuerpo.id as string;
}

/** El cuerpo de un alta completa; `cambios` se mezcla sobre cada parte. */
export function altaDeTrabajador(
  escenario: EscenarioDeTrabajadores,
  cambios: {
    trabajador?: Record<string, unknown>;
    relacion?: Record<string, unknown>;
    condicion?: Record<string, unknown>;
  } = {},
) {
  return {
    trabajador: {
      terceroId: escenario.terceroId,
      codigo: '',
      sexo: 'M',
      fechaDeNacimiento: '1990-05-10',
      nacionalidad: 'GT',
      estadoCivil: null,
      hijos: null,
      vecindadDepartamentoCodigo: '01',
      vecindadMunicipioCodigo: '01',
      afiliadoIgss: false,
      numeroDeAfiliacion: null,
      motivoSinIgss: 'Trabajador de temporada sin afiliación',
      formaDePago: 'efectivo',
      ...cambios.trabajador,
    },
    relacion: {
      fechaDeInicio: '2026-03-02',
      tipoDeContrato: 'obra_determinada',
      fechaDeFinEstimada: '2026-06-30',
      contratoEscrito: false,
      ...cambios.relacion,
    },
    condicion: {
      puestoId: escenario.puestoId,
      grupoDePagoId: escenario.grupoDePagoId,
      localidadId: escenario.localidadId,
      ...cambios.condicion,
    },
  };
}

/** Las entradas de auditoría de un recurso y un registro, en orden. */
export const rastroDe = (recurso: string, registroId: string) =>
  comoPropietario<{ accion: string; anterior: Record<string, any> }>(
    'select accion, anterior from core.auditoria where recurso = $1 and registro_id = $2 order by creado_en',
    [recurso, registroId],
  );
