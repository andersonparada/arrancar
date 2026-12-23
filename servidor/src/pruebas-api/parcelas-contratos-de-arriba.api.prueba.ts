/** La ficha de una división dice qué contratos de su terreno la cubren (`diseno-centros-de-costo.md` §5.1). */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PARCELAS,
  crearLocalidadDePrueba,
  cuerpoDeParcela,
  tipoDeParcelaDePrueba,
} from './soporte/escenario-de-parcelas.js';
import { RUTA_DE_CONTRATOS as RUTA, crearTerceroDePrueba, cuerpoDeContrato } from './soporte/escenario-de-contratos.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let base: { localidadId: string; contraparteId: string };
let terrenoId = '';
let loteId = '';

async function parcela(tipoId: string, codigo: string, parcelaMadreId: string | null = null): Promise<string> {
  const cambios = { codigo, nombre: `Parcela ${codigo}`, parcelaMadreId };
  const cuerpo = cuerpoDeParcela({ localidadId: base.localidadId, tipoId }, cambios);
  const creada = await cuenta.propietario.post(RUTA_DE_PARCELAS, cuerpo);
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id as string;
}

async function contrato(parcelaId: string): Promise<number> {
  const cuerpo = cuerpoDeContrato({ ...base, parcelaIds: [parcelaId] }, { fechaDeFin: null });
  const creado = await cuenta.propietario.post(RUTA, cuerpo);
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.numero as number;
}

const queCubren = async (parcelaId: string) => (await cuenta.propietario.get(`${RUTA}/que-cubren/${parcelaId}`)).cuerpo;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Con divisiones cubiertas',
    usuario: 'propietariocubiertas',
    modulos: ['terceros', 'parcelas'],
  });
  base = {
    localidadId: await crearLocalidadDePrueba(cuenta.propietario, 'QC-1'),
    contraparteId: await crearTerceroDePrueba(cuenta.propietario, 'Arrendador del Terreno, S. A.'),
  };
  const tipoId = await tipoDeParcelaDePrueba(cuenta.propietario);
  terrenoId = await parcela(tipoId, 'QC-T');
  loteId = await parcela(tipoId, 'QC-L', terrenoId);
});

describe('los contratos que cubren una división', () => {
  it('el del terreno completo la cubre; con contrato propio dice cuál manda', async () => {
    expect(await queCubren(loteId)).toEqual([]);
    const delTerreno = await contrato(terrenoId);

    expect(await queCubren(loteId)).toMatchObject([
      { contrato: { numero: delTerreno }, terrenoNombre: 'Parcela QC-T', situacion: 'rige', mandaOtro: null },
    ]);
    expect(await queCubren(terrenoId)).toEqual([]);

    const propio = await contrato(loteId);

    expect(await queCubren(loteId)).toMatchObject([
      { contrato: { numero: delTerreno }, mandaOtro: { numero: propio } },
    ]);
  });
});
