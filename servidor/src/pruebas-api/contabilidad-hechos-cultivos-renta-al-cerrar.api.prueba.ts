/**
 * El ajuste de la renta en porcentaje al cerrar, de punta a punta (CU-CT-b): la renta por pagar de cada arrendador sube o
 * baja con el cierre y, al reabrir, vuelve exactamente a como estaba.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  MODULOS_DE_ASIGNACIONES,
  RUTA_DE_ASIGNACIONES,
  armarEscenarioDeAsignaciones,
  propietarioDe,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { RUTA_DE_CICLOS } from './soporte/escenario-de-ciclos.js';
import { crearTerceroDePrueba } from './soporte/escenario-de-contratos.js';
import { crearBodega } from './soporte/escenario-de-kardex.js';
import { cicloConContratoDe, cuerpoDeRentaDe } from './soporte/escenario-de-renta-en-especie.js';

const PORCENTAJE = 'cultivos.renta_en_especie.porcentaje';
const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let articuloId = '';
let bodegaId = '';
let rentaPorPagar = '';

const propietario = () => propietarioDe(e);

async function prepararContabilidad(): Promise<void> {
  await fijarElInicioDeLaEmpresa(e.siembras.cuenta, '2026-01-01');
  const inicio = await propietario().put('/api/contabilidad/inicio', {
    ...{ fecha: '2026-01-01', caso: 'desde_la_carga', mascara: '9.9.99.99' },
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  await propietario().post('/api/contabilidad/cuentas', {
    ...{ codigo: '1', nombre: 'Activo', esDeDetalle: false, naturaleza: 'deudora', tipo: 'balance' },
  });
  const enProceso = await crearCuentaDeDetalle(propietario(), { codigo: '1.1', nombre: 'En proceso' });
  rentaPorPagar = await crearCuentaDeDetalle(propietario(), {
    ...{ codigo: '1.2', nombre: 'Renta en especie por pagar', naturaleza: 'acreedora' },
  });
  for (const [rol, cuentaId] of [
    ['cultivos_en_proceso', enProceso],
    ['renta_en_especie_por_pagar', rentaPorPagar],
  ]) {
    const enlace = await propietario().put(`/api/contabilidad/enlaces/${rol}`, { llave: null, cuentaId });
    expect(enlace.estado, JSON.stringify(enlace.cuerpo)).toBe(200);
  }
}

beforeAll(async () => {
  e = await armarEscenarioDeAsignaciones(entorno, 'rentacontable', [...MODULOS_DE_ASIGNACIONES, 'contabilidad']);
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.siembras.cuenta.empresaId });
  await prepararContabilidad();
  const referencias = await crearReferencias(propietario());
  bodegaId = await crearBodega(propietario());
  articuloId = await crearArticuloDe(e.siembras.cuenta, referencias, {
    tipoDeInventario: 'producto_terminado',
    manejaLotes: true,
  });
  const productos = await propietario().put(`/api/cultivos/cultivos/${e.siembras.anualId}/productos`, {
    productos: [{ articuloId, papel: 'principal', cuentaEnProduccion: true, precioDeReferencia: '2.00' }],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);
  const fijado = await entorno.soporte.put(`/api/configuracion/${PORCENTAJE}`, {
    ...{ nivel: 'empresa', valor: 'estimado_mensual_con_ajuste', motivo: 'Prueba' },
  });
  expect(fijado.estado, JSON.stringify(fijado.cuerpo)).toBe(204);
});

afterAll(async () => {
  await entorno.soporte.delete(`/api/configuracion/${PORCENTAJE}?nivel=empresa&motivo=Limpieza`);
});

/** Debe menos Haber de la renta por pagar de un arrendador, en centavos. */
async function saldoDe(arrendadorId: string): Promise<number> {
  const [fila] = await comoPropietario<{ saldo: string }>(
    `select coalesce(sum(round((l.debe - l.haber) * 100)), 0)::text as saldo
       from contabilidad.lineas_de_partida l
       join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
      where l.cuenta_id = $1 and l.tercero_id = $2 and p.estado = 'contabilizada'`,
    [rentaPorPagar, arrendadorId],
  );
  return Number(fila!.saldo);
}

/** Un ciclo con 100 quintales cosechados (renta del 20 %: 20 quintales) y `devengados` ya devengados a Q2.00. */
async function cicloDevengado(arrendador: string, devengados: string) {
  const arrendadorId = await crearTerceroDePrueba(propietario(), arrendador);
  const { cicloId, contratoId } = await cicloConContratoDe(e, arrendadorId, {
    ...{ formaDeRenta: 'especie_porcentaje', periodicidad: 'por_cosecha' },
    ...{ cantidadPorPeriodo: null, porcentajeDeCosecha: '20' },
  });
  const cosecha = await propietario().post('/api/cultivos/cosechas', {
    ...{ cicloId, fecha: '2026-05-20', bodegaId },
    renglones: [{ articuloId, cantidad: '100', metodoDeMedicion: 'bascula' }],
  });
  expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
  const devengo = await propietario().post(
    `${RUTA_DE_ASIGNACIONES}/renta-en-especie`,
    cuerpoDeRentaDe(e, { contratoId, articuloId, cicloId }, { cantidad: devengados, valorUnitario: '2.00' }),
  );
  expect(devengo.estado, JSON.stringify(devengo.cuerpo)).toBe(201);
  return { cicloId, arrendadorId };
}

describe('el ajuste de la renta en la contabilidad', () => {
  it.each([
    {
      caso: 'lo que falta aumenta la renta por pagar',
      nombre: 'Herederos de Pérez, S. A.',
      devengados: '10',
      ajuste: -2_000,
    },
    { caso: 'lo devengado de más la rebaja', nombre: 'Agrícola La Ceiba', devengados: '30', ajuste: 2_000 },
  ])('$caso, y reabrir la deja como estaba', async ({ nombre, devengados, ajuste }) => {
    const { cicloId, arrendadorId } = await cicloDevengado(nombre, devengados);
    const antes = await saldoDe(arrendadorId);
    expect(antes).toBe(-Number(devengados) * 200);

    const cierre = await propietario().post(`${RUTA_DE_CICLOS}/${cicloId}/cerrar`, {});

    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    expect(await saldoDe(arrendadorId)).toBe(antes + ajuste);
    const reabierto = await propietario().post(`${RUTA_DE_CICLOS}/${cicloId}/reabrir`, { motivo: 'Corregir' });
    expect(reabierto.estado, JSON.stringify(reabierto.cuerpo)).toBe(200);
    expect(await saldoDe(arrendadorId)).toBe(antes);
  });
});
