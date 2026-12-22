import { expect } from 'vitest';
import '../../modulos/core/contratos/contabilidad.contratos.js';
import '../../modulos/core/contratos/empresas.contratos.js';
import { dependenciasCompartidas } from '../../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { mediador } from '../../modulos/core/mediador/contexto.js';
import type { ClienteApi } from './cliente-api.js';
import { operadorDeLaCuenta } from './ordenes-de-bancos.js';
import {
  RUTA_DE_CICLOS,
  RUTA_DE_PLANTACIONES,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './escenario-de-ciclos.js';
import { fijarFechaDeInicio } from './escenario-de-saldos-de-activos.js';

export { RUTA_DE_CICLOS, RUTA_DE_PLANTACIONES };

/** El día de inicio de la empresa de las pruebas de la carga inicial: el corte de los saldos es el día anterior. */
export const INICIO = '2027-01-01';
export const CORTE = '2026-12-31';

export const rutaDeSaldo = (cicloId: string) => `${RUTA_DE_CICLOS}/${cicloId}/saldo-inicial`;

let contador = 0;

export async function fijarInicio(escenario: EscenarioDeSiembras, fecha = INICIO): Promise<void> {
  const respuesta = await fijarFechaDeInicio(escenario.cuenta, fecha);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

export async function crearRubro(escenario: EscenarioDeSiembras): Promise<string> {
  const creado = await escenario.cuenta.propietario.post('/api/cultivos/rubros', {
    nombre: `Rubro CI ${(contador += 1)}`,
    orden: 1,
    activo: true,
  });
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.id as string;
}

/** Un ciclo anual de maíz con una parcela nueva; devuelve su id. */
export async function crearCicloDeMaiz(escenario: EscenarioDeSiembras, cambios = {}): Promise<string> {
  const parcelaId = await crearParcelaSembrable(escenario, { codigo: `CI-P${(contador += 1)}`, uso: 'cultivo_anual' });
  const creado = await escenario.cuenta.propietario.post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(escenario, parcelaId, { codigo: `CI-${contador}`, ...cambios }),
  );
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.id as string;
}

/** Una plantación de café en formación con su ciclo de formación. */
export async function crearPlantacion(escenario: EscenarioDeSiembras): Promise<{ id: string; cicloId: string }> {
  const parcelaId = await crearParcelaSembrable(escenario, {
    codigo: `CI-PP${(contador += 1)}`,
    uso: 'cultivo_permanente',
  });
  const creada = await escenario.cuenta.propietario.post(RUTA_DE_PLANTACIONES, {
    codigo: `CI-PL${contador}`,
    localidadId: escenario.localidadId,
    cultivoId: escenario.permanenteId,
    fechaDeSiembra: '2026-03-01',
    plantas: 500,
    parcelas: [{ parcelaId, cantidad: '0.5', unidad: 'manzana' }],
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return { id: creada.cuerpo.id as string, cicloId: creada.cuerpo.cicloDeFormacionId as string };
}

/** El operador de un usuario de la cuenta (el propietario por omisión), para preguntar por el mediador como lo haría otro módulo. */
export async function operadorDe(escenario: EscenarioDeSiembras, usuario?: ClienteApi) {
  const propietario = await operadorDeLaCuenta(escenario.cuenta);
  if (!usuario) return propietario;
  const usuarioId = (await usuario.get('/api/sesion')).cuerpo.usuario.id as string;
  return { ...propietario, usuarioId };
}

/**
 * Lo que el módulo de Cultivos responde a una pregunta del mediador, hecha como la haría Contabilidad o Empresas (`null` si no
 * responde), por omisión como el propietario y, si se da `usuario`, como ese usuario (con su alcance de localidades).
 */
export async function preguntarACultivos<T>(
  escenario: EscenarioDeSiembras,
  preguntar: (
    operador: Awaited<ReturnType<typeof operadorDeLaCuenta>>,
  ) => Promise<Array<{ modulo: string; respuesta: T }>>,
  usuario?: ClienteApi,
): Promise<T | null> {
  const operador = await operadorDe(escenario, usuario);
  const respuestas = await dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, () => preguntar(operador));
  return respuestas.find(({ modulo }) => modulo === 'cultivos')?.respuesta ?? null;
}

export { mediador };
