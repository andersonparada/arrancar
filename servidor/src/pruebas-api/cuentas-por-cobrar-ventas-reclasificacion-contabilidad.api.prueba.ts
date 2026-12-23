/**
 * VCJ-4j con Contabilidad en marcha: el ajuste y la salida especial de una venta anulada quedan con su partida, un
 * recálculo posterior también se asienta (`cuentas-por-cobrar` no asienta su salida) y anularlos revierte la partida.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  anular,
  articuloALaVenta,
  darPermiso,
  prepararDescarga,
  vender,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { fijarElInicioDeLaEmpresa, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { anularAjuste, fijarRegimenDeIva } from './soporte/escenario-de-ajustes.js';
import { haceDias } from './soporte/escenario-de-documentos.js';
import { entrada } from './soporte/escenario-de-kardex.js';
import { enlazar, prepararCuentas, type Cuentas } from './soporte/escenario-de-hechos-de-inventarios.js';

const entorno = usarEntornoApi();
let e: EscenarioConDescarga;
let cuentas: Cuentas & { retiros: string; donaciones: string };

/** Las cuentas de patrimonio y de donaciones, que las pruebas de Inventarios no enlazan. */
async function cuentaEnlazada(codigo: string, rol: string, rubro: string): Promise<string> {
  const { propietario } = e.cuenta;
  const creada = await propietario.post('/api/contabilidad/cuentas', {
    ...{ codigo, nombre: rol, rubro, esDeDetalle: true, claseDeFlujo: 'operacion', naturaleza: 'deudora' },
    tipo: rubro === 'capital' ? 'balance' : 'resultados',
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const cuentaId = creada.cuerpo.id as string;
  const enlace = await enlazar(propietario, rol, { cuentaId });
  expect(enlace.estado, JSON.stringify(enlace.cuerpo)).toBe(200);
  return cuentaId;
}

beforeAll(async () => {
  e = await prepararDescarga(entorno, 'Asienta', ['contabilidad']);
  await fijarRegimenDeIva(e, 'general');
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
  await fijarElInicioDeLaEmpresa(e.cuenta, '2026-01-01');
  const inicio = await e.cuenta.propietario.put('/api/contabilidad/inicio', {
    ...{ fecha: '2026-01-01', caso: 'desde_la_carga', mascara: '9.9.99.99' },
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  const base = await prepararCuentas(e.cuenta.propietario);
  cuentas = {
    ...base,
    retiros: await cuentaEnlazada('1.8', 'retiros_del_propietario', 'capital'),
    donaciones: await cuentaEnlazada('6.7', 'donaciones_y_muestras', 'gastos_de_administracion'),
  };
  for (const permiso of ['inventarios.ajustes.aprobar', 'inventarios.salidas-especiales.crear']) {
    await darPermiso(e, e.encargadoId, permiso);
  }
});

const saldos = (nombres: (keyof typeof cuentas)[]) =>
  Promise.all(nombres.map((nombre) => saldoDeLaCuenta(cuentas[nombre])));

async function cambios(nombres: (keyof typeof cuentas)[], trabajo: () => Promise<unknown>) {
  const antes = await saldos(nombres);
  await trabajo();
  return (await saldos(nombres)).map((valor, indice) => valor - antes[indice]!);
}

async function anulada(mercaderia: Record<string, unknown>) {
  const { articuloId, productoId } = await articuloALaVenta(e, 10);
  const vendida = await vender(e, [productoId], { motivoDeControl: 'pendiente_de_fel' });
  expect(vendida.estado, JSON.stringify(vendida.cuerpo)).toBe(201);
  const venta = vendida.cuerpo;
  const respuesta = await anular(e, venta, { mercaderia });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return { articuloId, documento: respuesta.cuerpo.documentosDeInventario[0] };
}

/** La salida por venta (y por eso su anulación) queda en espera hasta VCJ-12; aquí se miran los de lo que la reemplaza. */
const conError = () =>
  comoPropietario(
    `select nombre, error_codigo from contabilidad.hechos where empresa_id = $1 and estado = 'con_error'
        and nombre in ('inventarios.ajuste_aprobado', 'inventarios.salida_especial', 'inventarios.costo_recalculado')`,
    [e.cuenta.empresaId],
  );

describe('las partidas de una venta anulada que se reclasifica', () => {
  it('la merma sin soporte va a pérdidas, el recálculo también y anular el ajuste la revierte', async () => {
    const nombres = ['noDeducible', 'costo'] as const;
    let creado: Awaited<ReturnType<typeof anulada>>;

    const alAnular = await cambios([...nombres], async () => {
      creado = await anulada({ volvio: false, causa: 'merma' });
    });
    // Una entrada con fecha anterior y más cara cambia el costo promedio de lo que salió hoy.
    const alRecalcular = await cambios([...nombres], () =>
      entrada(e.cuenta.propietario, {
        bodegaId: e.bodegaId,
        fecha: haceDias(1),
        renglones: [{ articuloId: creado.articuloId, cantidad: '10', costoTotal: '40.00' }],
      }),
    );
    const alRevertir = await cambios([...nombres], async () => {
      const respuesta = await anularAjuste(e.cuenta.propietario, creado.documento.ajusteId);
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    });

    expect(alAnular).toEqual([400, 0]);
    expect(alRecalcular[0]).toBeGreaterThan(0);
    expect(alRecalcular[1]).toBe(0);
    expect(alRevertir).toEqual([-(alAnular[0]! + alRecalcular[0]!), 0]);
    expect(await conError()).toEqual([]);
  });

  it.each([
    ['retiro_del_dueno', 'retiros'],
    ['donacion', 'donaciones'],
  ] as const)('la salida especial «%s» va a su cuenta, nunca al costo de ventas', async (causaConcreta, cuenta) => {
    const mercaderia = { volvio: false, causa: 'salida_especial', causaConcreta, soporte: 'Acta 1' };
    let documentoId = '';

    const alAnular = await cambios([cuenta, 'costo'], async () => {
      documentoId = (await anulada(mercaderia)).documento.documentoId;
    });
    const alRevertir = await cambios([cuenta, 'costo'], () =>
      e.cuenta.propietario.post(`/api/inventarios/salidas-especiales/${documentoId}/anular`, { motivo: 'Apareció' }),
    );

    expect(alAnular).toEqual([400, 0]);
    expect(alRevertir).toEqual([-400, 0]);
    expect(await conError()).toEqual([]);
  });
});
