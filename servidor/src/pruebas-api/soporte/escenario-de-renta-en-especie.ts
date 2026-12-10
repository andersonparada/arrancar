import { expect } from 'vitest';
import { RUTA_DE_CICLOS } from './escenario-de-ciclos.js';
import {
  cuerpoDeAsignacion,
  nuevoCicloDe,
  propietarioDe,
  type EscenarioDeAsignaciones,
} from './escenario-de-asignaciones.js';
import { RUTA_DE_CONTRATOS, cuerpoDeContrato } from './escenario-de-contratos.js';

/** Las condiciones de un contrato pagado en especie: 10 quintales de maíz al mes. */
export const CONDICIONES_EN_ESPECIE = {
  formaDeRenta: 'especie_cantidad',
  periodicidad: 'mensual',
  cantidadPorPeriodo: '10',
  unidadDeEspecie: 'quintal',
  producto: 'maíz',
  montoPorPeriodo: null,
  moneda: null,
  montoIncluyeIva: null,
};

/** Un ciclo nuevo con su parcela y un contrato de renta en especie (10 quintales de maíz al mes) sobre esa parcela. */
export async function cicloConContratoDe(
  e: EscenarioDeAsignaciones,
  contraparteId: string,
  cambios: Record<string, unknown> = {},
) {
  const propietario = propietarioDe(e);
  const cicloId = await nuevoCicloDe(e);
  const ficha = await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}`);
  const parcelaIds = ficha.cuerpo.parcelas.map(({ parcelaId }: { parcelaId: string }) => parcelaId);
  const contrato = await propietario.post(
    RUTA_DE_CONTRATOS,
    cuerpoDeContrato(
      { localidadId: e.siembras.localidadId, contraparteId, parcelaIds },
      { ...CONDICIONES_EN_ESPECIE, ...cambios },
    ),
  );
  expect(contrato.estado, JSON.stringify(contrato.cuerpo)).toBe(201);
  return { cicloId, contratoId: contrato.cuerpo.id as string, parcelaIds };
}

/** El cuerpo de una renta de mayo de 2026: 10 quintales a Q250.50, con lo que se cambie. */
export const cuerpoDeRentaDe = (
  e: EscenarioDeAsignaciones,
  datos: Record<string, unknown>,
  cambios: Record<string, unknown> = {},
) => cuerpoDeAsignacion(e, { mes: '2026-05-01', cantidad: '10', valorUnitario: '250.50', ...datos, ...cambios });
