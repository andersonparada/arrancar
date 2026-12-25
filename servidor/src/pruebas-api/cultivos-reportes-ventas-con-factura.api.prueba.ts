/** El ingreso de lo vendido con factura sale de su tipo, como en el Libro de ventas, y no del régimen del mes. */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { armarEscenarioDeLotes, type EscenarioDeLotes } from './soporte/escenario-de-lotes-vendidos.js';
import { RUTA_DE_REPORTES, type ReporteLeido } from './soporte/escenario-de-reportes-de-cultivos.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-10T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const entorno = usarEntornoApi();
let x: EscenarioDeLotes;
/** Lo que ingresa la venta del escenario sin factura ni IVA. */
let sinFactura: string;
let formaId: string;

beforeAll(async () => {
  x = await armarEscenarioDeLotes(entorno, 'Lotes con factura');
  sinFactura = await ingresos();
  formaId = await crearFormaFormal();
});

async function ingresos(): Promise<string> {
  const respuesta = await x.propietario.get(`${RUTA_DE_REPORTES}/rentabilidad?desde=2026-12-01&hasta=2026-12-31`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return (respuesta.cuerpo as ReporteLeido).filas.find((f) => f.ciclo === 'LOT-CIC')?.ingresos ?? '0.00';
}

/** Una venta con factura va en una forma formal, que la aplicación crea sola al registrarla. */
async function crearFormaFormal(): Promise<string> {
  const { empresaId } = x.operador;
  const [localidad] = await comoPropietario<{ id: string }>(
    `with tipo as (insert into empresas.tipos_de_localidad (empresa_id, nombre) values ($1, 'Sede de ventas') returning id)
     insert into empresas.localidades (empresa_id, tipo_id, codigo, nombre) select $1, id, 'FV', 'Sede' from tipo returning id`,
    [empresaId],
  );
  const [forma] = await comoPropietario<{ id: string }>(
    `insert into cuentas_por_cobrar.formas_de_venta (empresa_id, nombre, plantilla, modo_fel, tipo_dte, localidad_id)
     values ($1, 'Factura transcrita', 'ticket_80', 'transcrito', 'FACT', $2) returning id`,
    [empresaId, localidad!.id],
  );
  return forma!.id;
}

/** El dueño de la base quita los disparadores mientras arma la venta que la aplicación solo crea entera. */
async function disparadores(accion: 'enable' | 'disable'): Promise<void> {
  for (const tabla of ['certificaciones_fel', 'ventas']) {
    await comoPropietario(`alter table cuentas_por_cobrar.${tabla} ${accion} trigger user`, []);
  }
}

/** La venta del escenario, como si se hubiera registrado con esa factura en ese régimen. */
async function conFactura(tipoDte: string, regimen: string): Promise<void> {
  await disparadores('disable');
  const [certificacion] = await comoPropietario<{ id: string }>(
    `insert into cuentas_por_cobrar.certificaciones_fel
       (empresa_id, origen, medio, autorizacion, tipo_dte, serie, numero, fecha_de_emision, nit_del_emisor,
        verificacion, escrita_por)
     select empresa_id, 'venta_formal', 'transcripcion', $2, $3, 'A', $4, fecha, '1234567-9', 'sin_verificar', creado_por
       from cuentas_por_cobrar.ventas where id = $1 returning id`,
    [x.ventaId, randomUUID(), tipoDte, tipoDte],
  );
  await comoPropietario(
    `update cuentas_por_cobrar.ventas set certificacion_id = $2, regimen_iva = $3, clase = 'formal',
       estado_fiscal = 'transcrito', numeracion_id = null, numero_impreso = null, forma_id = $4 where id = $1`,
    [x.ventaId, certificacion!.id, regimen, formaId],
  );
  await disparadores('enable');
}

describe('ingreso de una venta con factura', () => {
  it('una FACT lleva IVA aunque el mes sea de pequeño contribuyente', async () => {
    await conFactura('FACT', 'pequeno_contribuyente');

    expect(await ingresos()).toBe((Number(sinFactura) / 1.12).toFixed(2));
  });

  it('una FPEQ en régimen general no lleva IVA', async () => {
    await conFactura('FPEQ', 'general');

    expect(await ingresos()).toBe(sinFactura);
  });
});
