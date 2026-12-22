/**
 * El Haber de la depreciación cargada a un ciclo con PostgreSQL (CU-CT, cuarta revisión): el cierre del mes se busca en
 * el registro por su período. Los eventos entran al registro como los publicarían Activos fijos y Cultivos.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { crearCuentaDeDetalle } from './soporte/contabilidad-de-modulos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { propietarioDe } from './soporte/escenario-de-asignaciones.js';
import {
  armarEscenarioDeCostoAsignado,
  iniciarContabilidadDeCostoAsignado,
  type EscenarioDeCostoAsignado,
} from './soporte/escenario-de-costo-asignado.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { RUTA_DE_HECHOS, RUTA_DE_PARTIDAS } from './soporte/escenario-de-hechos-api.js';
import { cerrarMesesDe2025 } from './soporte/lecturas-de-costo-asignado.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCostoAsignado;
/** La clase del activo solo importa como llave del enlace; aquí se usa el enlace general del rol. */
const claseId = randomUUID();

const propietario = () => propietarioDe(e.base);

const registrar = async (nombre: string, datos: object, ocurridoEn = new Date()) => {
  const { cuentaId, empresaId } = e.base.siembras.cuenta;
  await comoPropietario(
    `insert into core.registro_de_eventos (id, cuenta_id, empresa_id, nombre, version, datos, ocurrido_en)
     values (gen_random_uuid(), $1, $2, $3, 1, $4::jsonb, $5)`,
    [cuentaId, empresaId, nombre, JSON.stringify({ empresaId, ...datos }), ocurridoEn],
  );
  const reproceso = await propietario().post(`${RUTA_DE_HECHOS}/reprocesar`, {});
  expect(reproceso.estado, JSON.stringify(reproceso.cuerpo)).toBe(200);
};

const cerrarDepreciacion = (periodo: string, ocurridoEn?: Date) => {
  const cuota = {
    ...{ activoId: randomUUID(), claseId, incisoFiscal: 'vehiculos', libro: 'contable', montoCentavos: 50_000 },
    ...{ localidadId: e.base.siembras.localidadId, departamentoId: null, ocioso: false },
  };
  return registrar('activos-fijos.depreciacion_cerrada', { periodo, cuotas: [cuota] }, ocurridoEn);
};

/** Carga Q300.00 de la depreciación del mes a un ciclo de maíz y devuelve el asiento `[código, debe, haber]`. */
async function cargar(mes: string, fecha: string) {
  const { localidadId, anualId } = e.base.siembras;
  const cargoId = randomUUID();
  await registrar('cultivos.depreciacion_cargada', {
    ...{ localidadId, cicloId: randomUUID(), cultivoId: anualId, claseDeCiclo: 'anual', fecha, mes, cargoId },
    ...{ activoFijoId: randomUUID(), claseDeActivoId: claseId, aBolsa: false, montoCentavos: 30_000 },
  });
  const origen = `origenModulo=cultivos.cargos-por-depreciacion&origenDocumentoId=${cargoId}`;
  const [partida] = (await propietario().get(`${RUTA_DE_PARTIDAS}?${origen}`)).cuerpo.elementos;
  const ficha = (await propietario().get(`${RUTA_DE_PARTIDAS}/${partida.id}`)).cuerpo;
  const lineas = ficha.lineas as Array<{ cuentaCodigo: string; debe: string; haber: string }>;
  return lineas.map((l) => [l.cuentaCodigo, l.debe, l.haber]);
}

beforeAll(async () => {
  instalarDestinoFalso();
  e = await armarEscenarioDeCostoAsignado(entorno, 'depreciacioncargada');
  await iniciarContabilidadDeCostoAsignado(e, { empresa: '2025-10-01', contabilidad: '2025-11-01' });
  const cuentas = [
    ['gasto_de_depreciacion', { codigo: '2.4', nombre: 'Depreciación', resultados: true }],
    ['depreciacion_acumulada', { codigo: '1.8', nombre: 'Depreciación acumulada' }],
  ] as const;
  for (const [rol, cuenta] of cuentas) {
    const cuentaId = await crearCuentaDeDetalle(propietario(), cuenta);
    const enlace = await propietario().put(`/api/contabilidad/enlaces/${rol}`, { llave: null, cuentaId });
    expect(enlace.estado, JSON.stringify(enlace.cuerpo)).toBe(200);
  }
});

afterAll(() => vi.restoreAllMocks());

describe('el Haber de la depreciación cargada', () => {
  it('un mes que recogió la apertura va a la transitoria, sin gasto negativo', async () => {
    await cerrarDepreciacion('2025-10-01', new Date('2025-10-31T12:00:00Z'));

    expect(await cargar('2025-10-01', '2025-10-31')).toEqual([
      ['1.1', '300.00', '0.00'],
      ['1.4', '0.00', '300.00'],
    ]);
  });

  it('diciembre cargado tras cerrar diciembre va a otros ingresos', async () => {
    await cerrarDepreciacion('2025-12-01');
    await cerrarMesesDe2025(e, 11, 12);

    expect(await cargar('2025-12-01', '2026-01-01')).toEqual([
      ['1.1', '300.00', '0.00'],
      ['9.1', '0.00', '300.00'],
    ]);
  });
});
