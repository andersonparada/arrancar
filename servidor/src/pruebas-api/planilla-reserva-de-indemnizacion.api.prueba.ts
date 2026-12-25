import { readFile } from 'node:fs/promises';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { configurarEmpresa } from './soporte/escenario-de-documentos.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import {
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  RUTA_DE_PLANILLAS,
  semana,
} from './planilla-planillas.soporte.js';

/** PL-PROV-0: la reserva para indemnizaciones nace apagada, con un aviso que deja de salir cuando la empresa elige. */
const CLAVE = 'planilla.provisiones.indemnizacion';
const AVISO = 'reserva_de_indemnizacion_sin_decidir';
const MIGRACION = new URL('../modulos/planilla/migraciones/0144_pl_prov_0_reserva_apagada.sql', import.meta.url);
const entorno = usarEntornoApi();
let sinLibro: CuentaDePrueba;
let conLibro: CuentaDePrueba;

beforeAll(async () => {
  const alta = (usuario: string, modulos: string[]) =>
    darDeAltaCuenta(entorno, { nombre: usuario, usuario, modulos: ['terceros', 'planilla', ...modulos] });
  sinLibro = await alta('reservasinlibro', []);
  conLibro = await alta('reservaconlibro', ['libro-de-compras']);
});

const avisoDe = async (cuenta: CuentaDePrueba): Promise<string | undefined> => {
  const { cuerpo } = await cuenta.propietario.get('/api/planilla/datos-patronales');
  return (cuerpo.avisos as Array<{ codigo: string; mensaje: string }>).find(({ codigo }) => codigo === AVISO)?.mensaje;
};

describe('el aviso de la reserva para indemnizaciones', () => {
  it('es neutro sin régimen conocido y deja de salir al elegir, aunque sea «ninguna»', async () => {
    const antes = await avisoDe(sinLibro);
    await fijarVariableDePlanilla(entorno, sinLibro.empresaId, { clave: CLAVE, valor: 'ninguna' });

    expect(antes).toBe('Decida con su contador si llevará reserva para indemnizaciones y pida el cambio a soporte.');
    expect(await avisoDe(sinLibro)).toBeUndefined();
  });

  it('nombra el régimen sobre utilidades y no sale en el opcional simplificado', async () => {
    await configurarEmpresa(conLibro, { regimenIsr: 'utilidades' });
    const sobreUtilidades = await avisoDe(conLibro);
    await configurarEmpresa(conLibro, { regimenIsr: 'opcional_simplificado' });

    expect(sobreUtilidades).toMatch(/^Está en régimen sobre utilidades/);
    expect(await avisoDe(conLibro)).toBeUndefined();
  });
});

const guardadoDe = ({ empresaId }: CuentaDePrueba) =>
  comoPropietario<{ valor: string }>('select valor from core.configuraciones where empresa_id = $1 and clave = $2', [
    empresaId,
    CLAVE,
  ]);

const rastrosDe = ({ empresaId }: CuentaDePrueba) =>
  comoPropietario<{ motivo: string }>(
    `select motivo from core.auditoria
      where empresa_id = $1 and recurso = 'planilla.configuracion' and registro_id = $2 and usuario_id is null`,
    [empresaId, CLAVE],
  );

const migrar = async () => comoPropietario(await readFile(MIGRACION, 'utf8'), []);

/** Una empresa que calculó con el valor de fábrica anterior: recibo con la línea y nada guardado. */
async function empresaQueUsabaElDeFabrica(): Promise<CuentaDePrueba> {
  const cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Ya provisionaba',
    usuario: 'yaprovisionaba',
    modulos: ['terceros', 'planilla'],
  });
  // Indefinido: a los contratos a plazo o por obra no se les provisiona (P-33).
  const relacion = { tipoDeContrato: 'indefinido', fechaDeFinEstimada: null };
  const escenario = await prepararPlanilla(cuenta, { relacion });
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, 0);
  const ruta = `${RUTA_DE_PLANILLAS}/${planilla.id}`;
  const novedades = [novedadDeDias(escenario, semana(0).desde)];
  const registro = await cuenta.propietario.post(`${ruta}/novedades`, { novedades });
  expect(registro.estado, JSON.stringify(registro.cuerpo)).toBe(201);
  const calculo = await cuenta.propietario.post(`${ruta}/calcular`, {});
  expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
  await comoPropietario('delete from core.configuraciones where empresa_id = $1', [cuenta.empresaId]);
  return cuenta;
}

describe('la migración del valor de fábrica', () => {
  it('deja «fiscal» explícito y auditado solo a quien ya provisionaba con el de fábrica', async () => {
    const cuenta = await empresaQueUsabaElDeFabrica();

    await migrar();
    await migrar();

    expect(await guardadoDe(cuenta)).toEqual([{ valor: 'fiscal' }]);
    expect(await rastrosDe(cuenta)).toHaveLength(1);
    // La que eligió «ninguna» y la que nunca calculó quedan como estaban.
    expect(await guardadoDe(sinLibro)).toEqual([{ valor: 'ninguna' }]);
    expect(await guardadoDe(conLibro)).toEqual([]);
  });
});
