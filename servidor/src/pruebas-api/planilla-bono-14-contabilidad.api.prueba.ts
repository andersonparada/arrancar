/** PL-20c-1: la partida del Bono 14 y su pago con el dinero guardado de las ventas. */
import { beforeAll, describe, expect, it } from 'vitest';
import { armarContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { PERMISOS_DE_PAGOS, RUTA_DE_PAGOS, estadoDe, planillaAprobada } from './planilla-pagos.soporte.js';
import { prepararPlanilla } from './planilla-planillas.soporte.js';
import { MOTIVO_DE_DATOS, aprobarBono, prepararBono, recibosDelBono } from './planilla-bono-14.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { configurarEmpresa } from './soporte/escenario-de-documentos.js';
import { funciones, prepararVcj8, type EscenarioVcj8 } from './ventas-vcj8.soporte.js';
import { P } from './ventas-y-cobros.soporte.js';

const MODULOS = ['terceros', 'libro-de-compras', 'libro-de-ventas', 'cuentas-por-cobrar', 'planilla', 'bancos'];

const entorno = usarEntornoApi();
let e: EscenarioVcj8;
let c: ContabilidadDePlanilla;
let planillaId: string;
let caja: string;

async function bien(peticion: Promise<{ estado: number; cuerpo: any }>) {
  const respuesta = await peticion;
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
  return respuesta.cuerpo;
}

async function dejarPagarAlAprobador(): Promise<void> {
  const { usuario } = (await bien(c.aprobador.get('/api/sesion'))) as { usuario: { id: string } };
  await comoPropietario(
    `insert into core.usuario_permisos (cuenta_id, usuario_id, permiso)
     select (select cuenta_id from core.empresas where id = $1), $2, unnest($3::text[]) on conflict do nothing`,
    [e.cuenta.empresaId, usuario.id, [...PERMISOS_DE_PAGOS, 'planilla.pagos.pagar', `${P}.salidas-de-valores.crear`]],
  );
}

async function guardarEfectivo(): Promise<void> {
  caja = await crearCuentaDeDetalle(e.cuenta.propietario, { codigo: '1.8', nombre: 'Caja' });
  await c.enlazar('valores_por_depositar', null, caja);
  await c.enlazar('caja_general_de_planilla', null, caja);
  await bien(
    e.cuenta.propietario.post('/api/contabilidad/cuentas', {
      ...{ codigo: '3', nombre: 'Apertura', tipo: 'balance', naturaleza: 'deudora', esDeDetalle: false },
    }),
  );
  const puente = await crearCuentaDeDetalle(e.cuenta.propietario, { codigo: '3.1', nombre: 'Puente de apertura' });
  await c.enlazar('puente_de_apertura', null, puente);
  const conteo = await bien(e.dueno.post(`/api/${P}/conteos-de-valores`, { efectivo: '20000.00' }));
  await bien(
    e.dueno.post(`/api/${P}/conteos-de-valores/${conteo.id}/ajustes`, { motivo: 'Corte', tipo: 'saldo_inicial' }),
  );
}

beforeAll(async () => {
  e = await prepararVcj8(entorno, 'BonoDeFinca', [...MODULOS, 'contabilidad']);
  await configurarEmpresa(e.cuenta);
  await funciones(e.cuenta.empresaId, { caja: false });
  const escenario = await prepararPlanilla(e.cuenta, { jornalDelPuesto: '300' });
  c = await armarContabilidadDePlanilla(entorno, { cuenta: e.cuenta, escenario }, { nombre: 'BonoFinca' });
  await dejarPagarAlAprobador();
  await guardarEfectivo();
  await planillaAprobada(e.cuenta, { escenario, semana: 0, aprobador: c.aprobador });
  [planillaId] = (await prepararBono(c)) as [string];
  await bien(aprobarBono(c, planillaId, { motivoDatosIncompletos: MOTIVO_DE_DATOS }));
});

const lineasDeLaPartida = () =>
  comoPropietario<{ cuenta: string; debe: string; haber: string; glosa: string }>(
    `select k.nombre as cuenta, l.debe::text, l.haber::text, p.glosa
       from contabilidad.partidas p
       join contabilidad.lineas_de_partida l on l.partida_id = p.id
       join contabilidad.cuentas k on k.id = l.cuenta_id
      where p.origen_documento_id = $1 and p.reversa_de_id is null`,
    [planillaId],
  );

const suma = (lineas: { debe: string; haber: string }[], lado: 'debe' | 'haber') =>
  Math.round(lineas.reduce((total, linea) => total + Number(linea[lado]), 0) * 100);

describe('la partida del Bono 14', () => {
  it('con la provisión suficiente la carga completa contra sueldos por pagar, y dice qué período paga', async () => {
    const lineas = await lineasDeLaPartida();
    const [recibo] = await recibosDelBono(c, planillaId);
    const neto = Math.round(Number(recibo!.neto) * 100);

    expect(lineas[0]?.glosa).toContain('Bono 14, julio 2025 a junio 2026');
    expect(suma(lineas, 'debe')).toBe(neto);
    expect(
      suma(
        lineas.filter((l) => l.cuenta === 'Sueldos por pagar'),
        'haber',
      ),
    ).toBe(neto);
    const provision = suma(
      lineas.filter((l) => l.cuenta === 'Provisiones laborales'),
      'debe',
    );
    expect(provision).toBe(neto);
  });

  it('se paga con el dinero guardado de las ventas y sale de la caja', async () => {
    const [recibo] = await recibosDelBono(c, planillaId);
    const antes = await saldoDeLaCuenta(caja);
    await bien(
      e.dueno.post(`${RUTA_DE_PAGOS}/sin-banco`, {
        recibos: [{ reciboId: recibo!.id, constancia: 'firma' }],
        pagador: 'Caja de la finca',
        delDineroGuardado: true,
      }),
    );

    expect(await estadoDe(planillaId)).toEqual({ planilla: 'pagada', recibo: 'pagado' });
    const salida = Math.round(antes - (await saldoDeLaCuenta(caja)));
    expect(salida).toBe(Math.round(Number(recibo!.neto) * 100));
  });
});
