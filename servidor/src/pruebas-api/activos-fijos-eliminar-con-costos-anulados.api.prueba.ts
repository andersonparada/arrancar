/**
 * CT-ORI-f, P-3: no se elimina un activo si un costo suyo se anuló en un día distinto del que contó en el auxiliar, con la
 * contabilidad iniciada o no y con Contabilidad activa o apagada. Las pruebas van en orden y comparten la empresa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { datosDeActivo } from './soporte/escenario-de-activos.js';
import {
  activoCon,
  armarApertura,
  diferencias,
  exigir,
  saldoAl,
  type EmpresaDeApertura,
} from './soporte/escenario-de-apertura-de-activos.js';
import { ACTIVOS } from './soporte/escenario-de-divisiones.js';
import * as apertura from './soporte/escenario-de-hechos-de-la-apertura.js';

const MENSAJE =
  'Este activo tuvo costos que se anularon en otra fecha, por eso no se puede eliminar: hay que conservar su ' +
  'historial. Puede dejarlo sin costo o registrarle el costo correcto.';
/** El costo se anula hoy: la apertura lo cuenta al corte y su anulación lo saca después, así que se mira al día de hoy. */
const HOY = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Guatemala' });
const entorno = usarEntornoApi();
let empresa: EmpresaDeApertura;
let conCosto = '';

async function anularCostos(activoId: string): Promise<void> {
  const { propietario } = empresa.cuenta;
  const lista = (await propietario.get(`${ACTIVOS}/${activoId}/costos`)).cuerpo.costos as Array<{ id: string }>;
  for (const { id } of lista)
    exigir(await propietario.post(`/api/activos-fijos/costos/${id}/anular`, { motivo: 'No era así' }));
}

/** Un activo en construcción con Q500.00 capitalizados el 5 de abril y anulados el 20: antes del inicio. */
async function anuladoOtroDia(): Promise<string> {
  const id = await activoCon(empresa, { fecha: '2026-04-05', monto: '500.00' });
  await anularCostos(id);
  await comoPropietario(`update activos_fijos.costos set anulado_en = '2026-04-20T12:00:00Z' where activo_id = $1`, [
    id,
  ]);
  return id;
}

const eliminar = (activoId: string) => empresa.cuenta.propietario.delete(`${ACTIVOS}/${activoId}`);

async function seRechaza(activoId: string): Promise<void> {
  const auditoria = () =>
    comoPropietario('select count(*)::int as n from core.auditoria where empresa_id = $1', [empresa.cuenta.empresaId]);
  const antes = await auditoria();

  const respuesta = await eliminar(activoId);

  exigir(respuesta, 422);
  expect(respuesta.cuerpo.error).toMatchObject({ codigo: 'activo_con_costos_anulados', mensaje: MENSAJE });
  expect(await auditoria()).toEqual(antes);
  expect(await comoPropietario('select 1 from activos_fijos.costos where activo_id = $1', [activoId])).toHaveLength(1);
}

/** Un activo cuyo costo se capitaliza y se anula hoy. */
async function anuladoElMismoDia(tipoDeRegistro = 'activo'): Promise<string> {
  const { propietario } = empresa.cuenta;
  const creado = await propietario.post(ACTIVOS, datosDeActivo(empresa.claseId, { tipoDeRegistro }));
  exigir(creado, 201);
  const id = creado.cuerpo.id as string;
  const costo = {
    contrapartida: 'compra_sin_factura',
    claseDeCosto: 'adquisicion',
    fecha: '2026-04-05',
    monto: '500.00',
    documentoDeSoporte: 'Factura',
  };
  exigir(await propietario.post(`${ACTIVOS}/${id}/costos`, costo), 201);
  await anularCostos(id);
  return id;
}

beforeAll(async () => {
  empresa = await apertura.empresaDesdeMarzo(entorno, 'costosanulados');
  conCosto = await activoCon(empresa, { fecha: '2026-04-05', monto: '500.00' });
});

describe('sin la contabilidad iniciada', () => {
  it('anulado el mismo día en que se capitalizó, se elimina', async () => {
    exigir(await eliminar(await anuladoElMismoDia()), 204);
  });

  it('anulado otro día se rechaza, también un bien de control', async () => {
    await seRechaza(await anuladoOtroDia());

    const control = await anuladoElMismoDia('bien_de_control');
    await comoPropietario(`update activos_fijos.costos set creado_en = '2026-04-05T12:00:00Z' where activo_id = $1`, [
      control,
    ]);
    await seRechaza(control);
  });
});

describe('con la apertura armada', () => {
  it('se rechaza al anular otro día, con la carga reabierta y con Contabilidad apagada', async () => {
    await apertura.iniciar(empresa);
    await armarApertura(empresa);
    expect(await saldoAl(empresa.cuentas.obra, apertura.INICIO)).toBe(50_000);
    await apertura.reabrirCarga(empresa);
    await anularCostos(conCosto);
    await seRechaza(conCosto);

    await apertura.cerrarCarga(empresa);
    await seRechaza(conCosto);
    const modulo = `/api/plataforma/cuentas/${empresa.cuenta.cuentaId}/modulos/contabilidad`;
    exigir(await entorno.soporte.delete(modulo));
    await seRechaza(conCosto);
    exigir(await entorno.soporte.put(modulo));
  });

  it('como el activo sigue, construcciones en curso termina en cero y cuadra', async () => {
    expect(await saldoAl(empresa.cuentas.obra, HOY)).toBe(0);
    expect(await diferencias(empresa, HOY)).toEqual([]);
  });
});

describe('el borrado completo de la empresa', () => {
  it('con la apertura armada, Contabilidad apagada y un costo anulado otro día, borra todo', async () => {
    const modulo = `/api/plataforma/cuentas/${empresa.cuenta.cuentaId}/modulos/contabilidad`;
    exigir(await entorno.soporte.delete(modulo));

    await comoPropietario('delete from core.empresas where id = $1', [empresa.cuenta.empresaId]);

    expect(await comoPropietario('select 1 from activos_fijos.activos where id = $1', [conCosto])).toEqual([]);
  });
});
