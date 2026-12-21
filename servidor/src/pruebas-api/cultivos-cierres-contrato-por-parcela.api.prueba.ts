/**
 * CU-8, tercera revisión: la renta en porcentaje se evalúa parcela por parcela. Un ciclo en dos parcelas, con el
 * contrato A (parcela 1) vigente y el B (parcela 2) vencido el 31/10, y una cosecha del 15/11: B no queda con base 0.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS, crearParcelaSembrable, cuerpoDeCiclo } from './soporte/escenario-de-ciclos.js';
import {
  armarEscenarioDeAsignaciones,
  propietarioDe,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { RUTA_DE_CONTRATOS, crearTerceroDePrueba, cuerpoDeContrato } from './soporte/escenario-de-contratos.js';
import { crearBodega } from './soporte/escenario-de-kardex.js';
import { CONDICIONES_EN_ESPECIE } from './soporte/escenario-de-renta-en-especie.js';

const PORCENTAJE = 'cultivos.renta_en_especie.porcentaje';
const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let articuloId = '';
let bodegaId = '';
let contraparteId = '';

const propietario = () => propietarioDe(e);

async function contratoSobre(parcelaId: string, fechaDeFin: string): Promise<string> {
  const condiciones = {
    ...CONDICIONES_EN_ESPECIE,
    ...{ formaDeRenta: 'especie_porcentaje', periodicidad: 'por_cosecha', cantidadPorPeriodo: null },
    ...{ porcentajeDeCosecha: '20', fechaDeFin },
  };
  const contrato = await propietario().post(
    RUTA_DE_CONTRATOS,
    cuerpoDeContrato({ localidadId: e.siembras.localidadId, contraparteId, parcelaIds: [parcelaId] }, condiciones),
  );
  expect(contrato.estado, JSON.stringify(contrato.cuerpo)).toBe(201);
  return contrato.cuerpo.id as string;
}

beforeAll(async () => {
  e = await armarEscenarioDeAsignaciones(entorno, 'cierreporparcela');
  const referencias = await crearReferencias(propietario());
  bodegaId = await crearBodega(propietario());
  articuloId = await crearArticuloDe(e.siembras.cuenta, referencias, {
    tipoDeInventario: 'producto_terminado',
    manejaLotes: true,
  });
  await propietario().put(`/api/cultivos/cultivos/${e.siembras.anualId}/productos`, {
    productos: [{ articuloId, papel: 'principal', cuentaEnProduccion: true, precioDeReferencia: '2.00' }],
  });
  const rubro = await propietario().post('/api/cultivos/rubros', { nombre: 'Arrendamiento', orden: 9, activo: true });
  expect(rubro.estado, JSON.stringify(rubro.cuerpo)).toBe(201);
  contraparteId = await crearTerceroDePrueba(propietario(), 'Dueño de la Tierra, S. A.');
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.siembras.cuenta.empresaId });
  const fijada = await entorno.soporte.put(`/api/configuracion/${PORCENTAJE}`, {
    ...{ nivel: 'empresa', valor: 'estimado_mensual_con_ajuste', motivo: 'Prueba' },
  });
  expect(fijada.estado, JSON.stringify(fijada.cuerpo)).toBe(204);
});

afterAll(async () => {
  await entorno.soporte.delete(`/api/configuracion/${PORCENTAJE}?nivel=empresa&motivo=Limpieza`);
});

describe('la renta en porcentaje por parcela al cerrar', () => {
  it('el contrato vencido de una parcela cobra su parte de la cosecha tardía y avisa, aunque el de la otra siga vigente', async () => {
    const primera = await crearParcelaSembrable(e.siembras, { codigo: 'PP-1', uso: 'cultivo_anual' });
    const segunda = await crearParcelaSembrable(e.siembras, { codigo: 'PP-2', uso: 'cultivo_anual' });
    const ciclo = await propietario().post(
      RUTA_DE_CICLOS,
      cuerpoDeCiclo(e.siembras, primera, {
        codigo: 'PP-C1',
        parcelas: [primera, segunda].map((parcelaId) => ({ parcelaId, cantidad: '0.5', unidad: 'manzana' })),
      }),
    );
    expect(ciclo.estado, JSON.stringify(ciclo.cuerpo)).toBe(201);
    const cicloId = ciclo.cuerpo.id as string;
    const vigente = await contratoSobre(primera, '2027-12-31');
    const vencido = await contratoSobre(segunda, '2026-10-31');
    const cosecha = await propietario().post('/api/cultivos/cosechas', {
      cicloId,
      fecha: '2026-11-15',
      bodegaId,
      renglones: [{ articuloId, cantidad: '100', metodoDeMedicion: 'bascula' }],
    });
    expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);

    const propuesta = await propietario().post(`${RUTA_DE_CICLOS}/${cicloId}/cierre/propuesta`, {});

    expect(propuesta.estado, JSON.stringify(propuesta.cuerpo)).toBe(200);
    const cantidades = Object.fromEntries(
      propuesta.cuerpo.ajustesDeRenta.map((a: { contratoId: string; cantidad: string }) => [a.contratoId, a.cantidad]),
    );
    expect(cantidades).toEqual({ [vigente]: '10.0000', [vencido]: '10.0000' });
    const fuera = propuesta.cuerpo.avisos.filter((a: { codigo: string }) => a.codigo === 'cosecha_fuera_de_contrato');
    expect(fuera).toHaveLength(1);
    expect(fuera[0].mensaje).toContain('15/11/2026');
    expect(fuera[0].mensaje).toContain('PP-2');
  });
});
