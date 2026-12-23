import { describe, expect, it } from 'vitest';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { JornadaDeCuadrilla } from '../../../dominio/cuadrillas/jornada-de-cuadrilla.js';
import { Cuadrilla } from '../../../dominio/cuadrillas/cuadrilla.js';
import type { DependenciasDelReparto } from './dependencias-del-reparto.js';
import { RepartirJornada } from './repartir-jornada.js';

/** El orden de los candados de §39.11: todas las planillas, del reparto anterior y del nuevo, antes que las personas. */

const cuadrilla = Cuadrilla.crear(
  Identificador.nuevo<'Empresa'>(),
  {
    nombre: 'Carga',
    clase: 'propia',
    localidadId: 'localidad',
    grupoDePagoId: 'grupo-de-hoy',
    puestoId: 'puesto',
    encargadoTrabajadorId: null,
    conceptoDeUnidadesId: null,
    unidad: null,
    descripcionDelHecho: null,
    contratistaTerceroId: null,
    numeroPatronalDelContratista: null,
    contratoEscrito: null,
    mediosPropios: null,
    empresaDirigeElTrabajo: null,
    documentoDeCobro: null,
    tarifaDiaria: null,
    tarifaPorUnidad: null,
    vigenteDesde: '2026-03-02',
    vigenteHasta: null,
    observaciones: null,
  },
  { encargadoObligatorio: false },
);

/** La jornada se anotó cuando la cuadrilla tenía otro grupo de pago. */
const jornada = JornadaDeCuadrilla.anotar(
  { ...cuadrilla.instantanea(), grupoDePagoId: 'grupo-de-la-jornada' },
  {
    localidadId: 'localidad',
    fecha: '2026-03-03',
    personas: 2,
    jornales: null,
    unidades: null,
    observaciones: null,
  },
);

async function pasosDe(asistentes: object[]): Promise<string[]> {
  const pasos: string[] = [];
  const dependencias = {
    unidadDeTrabajo: { ejecutar: (_: unknown, accion: () => unknown) => accion() },
    operaciones: {},
    jornadas: { buscarParaCambiar: async () => jornada },
    cuadrillas: { buscar: async () => cuadrilla },
    politicas: { personasDeOtroGrupo: async () => 'avisar', altasConJornadasAnteriores: async () => 'avisar' },
    consultas: {
      planillasDeLaFecha: async (grupos: string[]) => {
        pasos.push(`planillas: ${[...grupos].sort().join(', ')}`);
        return [];
      },
    },
    reparto: {
      gruposDeSusNovedades: async () => ['grupo-del-reparto-anterior'],
      bloquearPersonas: async () => {
        pasos.push('personas');
        throw new Error('hasta aquí');
      },
    },
    delReparto: {
      condicionesDeLaFecha: async (ids: string[]) =>
        new Map(ids.map((id) => [id, { grupoDePagoId: 'grupo-de-la-persona' }])),
    },
    altaRapida: { ejecutar: async () => [{ trabajadorId: 'nueva', posibleDuplicado: false }] },
    puestos: { obtener: async () => ({ naturalezaDeLaLabor: 'permanente' }) },
  } as unknown as DependenciasDelReparto;
  const peticion = {
    jornadaId: jornada.id.valor,
    solicitud: { repartidaEn: null, asistentes },
    permisos: { puedeDarDeAlta: true, vista: {} },
  } as unknown as Parameters<RepartirJornada['ejecutar']>[1];
  const operador = { empresaId: 'empresa', usuarioId: 'usuario' } as Parameters<RepartirJornada['ejecutar']>[0];
  await expect(new RepartirJornada(dependencias).ejecutar(operador, peticion)).rejects.toThrow('hasta aquí');
  return pasos;
}

const conFicha = (trabajadorId: string) => ({ trabajadorId, jornales: '1', unidades: null });

describe('los candados del reparto', () => {
  it('las planillas del reparto anterior y del nuevo se toman juntas, antes que las personas', async () => {
    expect(await pasosDe([conFicha('una'), conFicha('otra')])).toEqual([
      'planillas: grupo-de-la-jornada, grupo-de-la-persona, grupo-del-reparto-anterior',
      'personas',
    ]);
  });

  it('con un alta también la del grupo de la cuadrilla, que es donde entra la persona nueva', async () => {
    expect(await pasosDe([conFicha('una'), { personaNueva: {}, jornales: '1', unidades: null }])).toEqual([
      'planillas: grupo-de-hoy, grupo-de-la-jornada, grupo-de-la-persona, grupo-del-reparto-anterior',
      'personas',
    ]);
  });
});
