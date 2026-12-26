import { expect } from 'vitest';
import { MODULOS_DE_CULTIVOS } from '../cultivos.soporte.js';
import type { ClienteApi } from './cliente-api.js';
import {
  RUTA_DE_PARCELAS,
  crearLocalidadDePrueba,
  cuerpoDeMedicion,
  cuerpoDeParcela,
  tipoDeParcelaDePrueba,
} from './escenario-de-parcelas.js';
import type { usarEntornoApi } from './entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './escenarios.js';

export const RUTA_DE_CICLOS = '/api/cultivos/ciclos';
export const RUTA_DE_PLANTACIONES = '/api/cultivos/plantaciones';

/** Lo que necesitan las pruebas de siembras: una cuenta con Parcelas y Cultivos, una localidad y dos cultivos. */
export interface EscenarioDeSiembras {
  cuenta: CuentaDePrueba;
  localidadId: string;
  tipoId: string;
  anualId: string;
  permanenteId: string;
}

async function crearCultivo(usuario: ClienteApi, cuerpo: Record<string, unknown>): Promise<string> {
  const creado = await usuario.post('/api/cultivos/cultivos', { activo: true, ...cuerpo });
  expect(creado.estado).toBe(201);
  return creado.cuerpo.id as string;
}

/** Arma la cuenta con un cultivo anual (maíz) y uno permanente en plantación (café). */
export async function armarEscenarioDeSiembras(
  entorno: ReturnType<typeof usarEntornoApi>,
  usuario: string,
  modulosAdemas: string[] = [],
): Promise<EscenarioDeSiembras> {
  const cuenta = await darDeAltaCuenta(entorno, {
    nombre: `Siembras ${usuario}`,
    usuario,
    modulos: [...MODULOS_DE_CULTIVOS, ...modulosAdemas],
  });
  const localidadId = await crearLocalidadDePrueba(cuenta.propietario, 'SIE-1');
  const tipoId = await tipoDeParcelaDePrueba(cuenta.propietario);
  const anualId = await crearCultivo(cuenta.propietario, { nombre: 'Maíz', clase: 'anual', diasDeCiclo: 120 });
  const permanenteId = await crearCultivo(cuenta.propietario, {
    nombre: 'Café',
    clase: 'permanente',
    tratamientoDeSiembra: 'plantacion',
    mesesDeFormacion: 30,
  });
  return { cuenta, localidadId, tipoId, anualId, permanenteId };
}

/** Una parcela con superficie útil de 1 manzana (6,987.37 m²) y el uso pedido desde el 1 de enero de 2026 o `desde`. */
export async function crearParcelaSembrable(
  escenario: EscenarioDeSiembras,
  {
    codigo,
    uso,
    desde = '2026-01-01',
  }: { codigo: string; uso: 'cultivo_anual' | 'cultivo_permanente'; desde?: string },
): Promise<string> {
  const { cuenta, localidadId, tipoId } = escenario;
  const creada = await cuenta.propietario.post(
    RUTA_DE_PARCELAS,
    cuerpoDeParcela({ localidadId, tipoId }, { codigo, nombre: codigo }),
  );
  expect(creada.estado).toBe(201);
  const id = creada.cuerpo.id as string;
  const medida = await cuenta.propietario.post(
    `${RUTA_DE_PARCELAS}/${id}/mediciones`,
    cuerpoDeMedicion({ cantidadOriginal: '2', cantidadUtil: '1', vigenteDesde: desde }),
  );
  expect(medida.estado).toBe(201);
  const abierto = await cuenta.propietario.post(`${RUTA_DE_PARCELAS}/${id}/usos`, { uso, desde });
  expect(abierto.estado).toBe(201);
  return id;
}

/** El cuerpo para registrar un ciclo anual de maíz en una parcela; cada prueba cambia lo que le interesa. */
export const cuerpoDeCiclo = (
  escenario: EscenarioDeSiembras,
  parcelaId: string,
  cambios: Record<string, unknown> = {},
): Record<string, unknown> => ({
  codigo: 'C-1',
  nombre: 'Maíz de primera',
  localidadId: escenario.localidadId,
  clase: 'anual',
  cultivoId: escenario.anualId,
  fechaDeSiembraPlaneada: '2026-05-01',
  parcelas: [{ parcelaId, cantidad: '0.5', unidad: 'manzana' }],
  ...cambios,
});
