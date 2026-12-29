/** CA-12 de punta a punta: Activos fijos responde las bases y el aviso sale en la revisión del año. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { empresaConInicio } from './soporte/apertura-por-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { claseDe } from './soporte/escenario-de-activos.js';
import { revisarAnio } from './soporte/escenario-de-cierre-del-ejercicio.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import { RUTA_DE_MARCOS } from './soporte/escenario-de-estados-api.js';
import { cargarSaldo } from './soporte/escenario-de-saldos-de-activos.js';
import type { CuentaDePrueba } from './soporte/escenarios.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-03-20T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;

const AVISO = 'bases_fiscales_y_contables_distintas';
const hallazgos = async () =>
  ((await revisarAnio(cuenta.propietario, 2026)).hallazgos as { codigo: string; mensaje: string }[]).filter(
    ({ codigo }) => codigo === AVISO,
  );

beforeAll(async () => {
  const usuario = 'cierreconbases';
  cuenta = await empresaConInicio(entorno, {
    nombre: usuario,
    usuario,
    fechaDeInicio: '2026-01-01',
    modulos: ['terceros', 'libro-de-compras', 'contabilidad', 'activos-fijos'],
  });
  const inicio = await cuenta.propietario.put('/api/contabilidad/inicio', {
    fecha: '2026-01-01',
    caso: 'desde_la_carga',
    mascara: '9.9.99.99',
    firmaRepresentante: 'Ana Pérez',
    firmaContador: 'Luis Gómez',
    registroDelContador: '1234',
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  await consultar(
    `insert into libro_de_compras.datos_fiscales_de_empresa (empresa_id, tipo_de_persona, regimen_iva, regimen_isr)
     values ($1, 'juridica', 'general', 'utilidades')`,
    [cuenta.empresaId],
  );
  // Depreciado 50,000 para la contabilidad y 72,000 para el impuesto: las dos bases difieren.
  await cargarSaldo(cuenta, await claseDe(cuenta, 'Vehículos'));
});

const marco = async (cual: string) => {
  const respuesta = await cuenta.propietario.put(`${RUTA_DE_MARCOS}/2026`, { marco: cual });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
};

describe('bases contables y fiscales distintas', () => {
  it('con las NIIF para las PYMES y el régimen sobre utilidades, avisa cuántos bienes difieren', async () => {
    await marco('niif_pymes');

    expect(await hallazgos()).toEqual([
      expect.objectContaining({ nivel: 'aviso', mensaje: expect.stringMatching(/^1 bien tiene/) }),
    ]);
  });
});
