import { randomUUID } from 'node:crypto';
import {
  AuditoriaEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { SalarioMinimo } from '../../../dominio/cifras.js';
import { ConceptosEnMemoria, PuestosEnMemoria, catalogoDeLeyDePrueba } from '../../../pruebas/dobles-de-puestos.js';
import { AvisosDelPuesto } from '../../avisos-del-puesto.js';
import type { SolicitudDePuesto } from '../../dto/puesto.dto.js';
import { LectorDeCifras } from '../../lector-de-cifras.js';
import { PreparadorDePuesto } from '../../preparador-de-puesto.js';
import { CifrasEnMemoria } from '../cifras-en-memoria.soporte.js';
import { InactivarPuesto, ReactivarPuesto } from './cambiar-estado-de-puesto.js';
import { CrearPuesto } from './crear-puesto.js';
import { EditarPuesto } from './editar-puesto.js';
import { EliminarPuesto } from './eliminar-puesto.js';
import { ListarPuestos } from './listar-puestos.js';
import { ObtenerPuesto } from './obtener-puesto.js';
import { ProponerPuesto } from './proponer-puesto.js';

export const operador = operadorDePrueba();
export const conMontos = { verMontos: true };
export const sinMontos = { verMontos: false };
export const DEPARTAMENTO = randomUUID();
export const DEPARTAMENTO_INACTIVO = randomUUID();

/** «Secretaria» de `docs/modulos/diseno-planilla.md` §21.2: sueldo de Q4,000 mensual. */
export const secretaria = (cambios: Partial<SolicitudDePuesto> = {}): SolicitudDePuesto => ({
  nombre: 'Secretaria',
  descripcion: null,
  departamentoId: null,
  actividad: 'no_agricola',
  tipoDePago: 'sueldo',
  periodicidad: 'mensual',
  salarioBase: '4000.00',
  unidadDelSalario: 'mes',
  jornada: 'diurna',
  horasSemanales: null,
  destinoDelCosto: 'administracion',
  claseDeTrabajo: 'intelectual',
  naturalezaDeLaLabor: 'permanente',
  ...cambios,
});

/** «Cortador de café» de §21.2: jornal por día, semanal, por temporada. */
export const cortador = (cambios: Partial<SolicitudDePuesto> = {}): SolicitudDePuesto =>
  secretaria({
    nombre: 'Cortador de café',
    actividad: 'agricola',
    tipoDePago: 'mixto',
    periodicidad: 'semanal',
    salarioBase: '110.00',
    unidadDelSalario: 'dia',
    claseDeTrabajo: 'manual',
    naturalezaDeLaLabor: 'temporal',
    destinoDelCosto: 'produccion',
    ...cambios,
  });

/** Los mínimos de 2026 de la semilla de las pruebas del lector: agrícola de la circunscripción 2 y no agrícola de la 1. */
async function lectorConMinimos() {
  const salarios = new CifrasEnMemoria<SalarioMinimo>((a, b) => a.actividad === b.actividad);
  const fuente = 'prueba';
  const base = { vigenteDesde: '2026-01-01', fuente };
  await salarios.agregar({ ...base, actividad: 'agricola', circunscripcion: 2, diario: '119.21', mensual: '3625.89' });
  await salarios.agregar({
    ...base,
    actividad: 'no_agricola',
    circunscripcion: 1,
    diario: '128.00',
    mensual: '3893.33',
  });
  const vacio = new CifrasEnMemoria<never>(() => false);
  return new LectorDeCifras({ parametros: vacio, salarios, circunscripciones: vacio, escala: vacio });
}

/** Los casos de uso con todo en memoria; `auditoria` es lo que dejaron registrado. */
export async function casosDeUso() {
  const conceptos = new ConceptosEnMemoria(catalogoDeLeyDePrueba());
  const departamentos = new Map([
    [DEPARTAMENTO, { nombre: 'Campo', activo: true }],
    [DEPARTAMENTO_INACTIVO, { nombre: 'Viejo', activo: false }],
  ]);
  const puestos = new PuestosEnMemoria(conceptos, departamentos);
  const auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: puestos,
    consultas: puestos,
    auditoria,
    preparador: new PreparadorDePuesto(conceptos, puestos, async () => {}),
    avisos: new AvisosDelPuesto(await lectorConMinimos(), new RelojFijo('2026-09-29')),
  };
  return {
    auditoria,
    listar: new ListarPuestos(dependencias),
    obtener: new ObtenerPuesto(dependencias),
    proponer: new ProponerPuesto(dependencias),
    crear: new CrearPuesto(dependencias),
    editar: new EditarPuesto(dependencias),
    inactivar: new InactivarPuesto(dependencias),
    reactivar: new ReactivarPuesto(dependencias),
    eliminar: new EliminarPuesto(dependencias),
  };
}

export const codigos = (puesto: { conceptos: Array<{ codigo: string }> }) =>
  puesto.conceptos.map(({ codigo }) => codigo);
