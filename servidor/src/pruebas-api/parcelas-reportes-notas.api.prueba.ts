import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PARCELAS,
  crearLocalidadDePrueba,
  cuerpoDeMedicion,
  cuerpoDeParcela,
  tipoDeParcelaDePrueba,
} from './soporte/escenario-de-parcelas.js';
import { RUTA_DE_CONTRATOS, crearTerceroDePrueba, cuerpoDeContrato } from './soporte/escenario-de-contratos.js';

const REPORTES = '/api/parcelas/reportes';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let base: { localidadId: string; tipoId: string };

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Notas de reportes',
    usuario: 'propietarionotas',
    modulos: ['terceros', 'parcelas'],
  });
  base = {
    localidadId: await crearLocalidadDePrueba(cuenta.propietario, 'NOT-1'),
    tipoId: await tipoDeParcelaDePrueba(cuenta.propietario),
  };
});

const crear = async (cambios: Record<string, unknown>): Promise<string> => {
  const creada = await cuenta.propietario.post(RUTA_DE_PARCELAS, cuerpoDeParcela(base, cambios));
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id as string;
};

describe('nota del reporte de superficie', () => {
  it('avisa de la madre medida cuyas subparcelas no tienen medición, y calla si ya la tienen', async () => {
    const madre = await crear({ codigo: 'NOT-M', nombre: 'Madre medida', medicion: cuerpoDeMedicion() });
    const hija = await crear({ codigo: 'NOT-H', nombre: 'Hija sin medir', parcelaMadreId: madre });
    const ruta = `${REPORTES}/superficie-por-localidad-y-uso?fecha=2026-06-01&localidadId=${base.localidadId}`;

    const sinMedir = await cuenta.propietario.get(ruta);
    const medicion = await cuenta.propietario.post(`${RUTA_DE_PARCELAS}/${hija}/mediciones`, cuerpoDeMedicion());
    const medida = await cuenta.propietario.get(ruta);

    expect(medicion.estado, JSON.stringify(medicion.cuerpo)).toBe(201);
    expect(sinMedir.cuerpo.notas).toHaveLength(1);
    expect(sinMedir.cuerpo.notas[0]).toContain('NOT-M');
    expect(medida.cuerpo.notas).toEqual([]);
  });
});

describe('calendario de rentas', () => {
  it('no muestra las cuotas de los contratos anulados', async () => {
    const parcelaId = await crear({ codigo: 'NOT-C', nombre: 'Con contrato' });
    const contraparteId = await crearTerceroDePrueba(cuenta.propietario, 'Arrendador de notas');
    const contrato = await cuenta.propietario.post(
      RUTA_DE_CONTRATOS,
      cuerpoDeContrato({ localidadId: base.localidadId, contraparteId, parcelaIds: [parcelaId] }),
    );
    expect(contrato.estado, JSON.stringify(contrato.cuerpo)).toBe(201);
    const ruta = `${REPORTES}/calendario-de-rentas?desde=2026-01-01&hasta=2026-12-31`;

    const antes = await cuenta.propietario.get(ruta);
    const anulado = await cuenta.propietario.post(`${RUTA_DE_CONTRATOS}/${contrato.cuerpo.id}/anular`, {
      motivo: 'Registrado por error',
    });
    const despues = await cuenta.propietario.get(ruta);

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(antes.cuerpo.filas).toHaveLength(12);
    expect(despues.cuerpo.filas).toEqual([]);
    expect(despues.cuerpo.totales).toEqual([]);
  });
});
