/**
 * VCJ-4j con Contabilidad en marcha: el ajuste y la salida especial de una venta anulada quedan con su partida, un
 * recálculo posterior también se asienta (`cuentas-por-cobrar` no asienta su salida) y anularlos revierte la partida.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  anulada as anuladaEn,
  lineasDelDocumento,
  partida,
  prepararVentasContables,
  type CuentasDeLaVentaAnulada,
} from './ventas-reclasificadas-con-contabilidad.soporte.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';
import type { EscenarioConDescarga } from './ventas-con-descarga.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { anularAjuste } from './soporte/escenario-de-ajustes.js';
import { diasDelEjercicio, haceDias } from './soporte/escenario-de-documentos.js';
import { entrada } from './soporte/escenario-de-kardex.js';
import { crearImagenPng } from './soporte/imagenes.js';

const entorno = usarEntornoApi();
let e: EscenarioConDescarga;
let cuentas: CuentasDeLaVentaAnulada;

beforeAll(async () => {
  ({ e, cuentas } = await prepararVentasContables(entorno, 'Asienta'));
});

const saldos = (nombres: (keyof typeof cuentas)[]) =>
  Promise.all(nombres.map((nombre) => saldoDeLaCuenta(cuentas[nombre])));

async function cambios(nombres: (keyof typeof cuentas)[], trabajo: () => Promise<unknown>) {
  const antes = await saldos(nombres);
  await trabajo();
  return (await saldos(nombres)).map((valor, indice) => valor - antes[indice]!);
}

const anulada = (mercaderia: Record<string, unknown>) => anuladaEn(e, mercaderia);

/** Los hechos de lo que reemplaza a la salida por venta. */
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
    // Una entrada anterior (o de hoy, el 1 de enero) y más cara cambia el costo promedio de lo que salió hoy.
    const alRecalcular = await cambios([...nombres], () =>
      entrada(e.cuenta.propietario, {
        bodegaId: e.bodegaId,
        fecha: haceDias(diasDelEjercicio(1)),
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

describe('cada causa en su cuenta, y nada en el costo de ventas', () => {
  it('la merma con soporte va a los faltantes con soporte', async () => {
    const imagen = await crearImagenPng();
    const subida = await e.vendedor.subirImagen('POST', `${VENTAS}/soportes-de-merma`, imagen);

    const { documento } = await anulada({
      ...{ volvio: false, causa: 'merma', causaConcreta: 'robo_o_hurto', soporteNumero: 'MP-1' },
      soporteArchivoId: subida.cuerpo.archivoId,
    });

    expect(await lineasDelDocumento(documento)).toEqual(partida(cuentas.conSoporte, cuentas.inventario, 400));
    expect(await conError()).toEqual([]);
  });

  it('la muestra va a las muestras', async () => {
    const mercaderia = { volvio: false, causa: 'salida_especial', causaConcreta: 'muestra', soporte: 'Acta 1' };

    const { documento } = await anulada(mercaderia);

    expect(await lineasDelDocumento(documento)).toEqual(partida(cuentas.muestras, cuentas.inventario, 400));
    expect(await conError()).toEqual([]);
  });

  it.each([
    ['retiro_del_dueno', 'retiros'],
    ['muestra', 'muestras'],
  ] as const)('el costo recalculado de «%s» va por la diferencia a su cuenta', async (causaConcreta, cuenta) => {
    const mercaderia = { volvio: false, causa: 'salida_especial', causaConcreta, soporte: 'Acta 1' };
    const { articuloId, documento } = await anulada(mercaderia);
    const antes = (await lineasDelDocumento(documento)).map((linea) => linea.partidaId);

    // Diez a Q4.00 con fecha de ayer (o de hoy, el 1 de enero): el promedio pasa de Q2.00 a Q3.00
    // y las dos que salieron cuestan Q2.00 más.
    const registrada = await entrada(e.cuenta.propietario, {
      bodegaId: e.bodegaId,
      fecha: haceDias(diasDelEjercicio(1)),
      renglones: [{ articuloId, cantidad: '10', costoTotal: '40.00' }],
    });
    expect(registrada.estado, JSON.stringify(registrada.cuerpo)).toBe(201);
    const nuevas = (await lineasDelDocumento(documento)).filter((linea) => !antes.includes(linea.partidaId));

    expect(nuevas).toEqual(partida(cuentas[cuenta], cuentas.inventario, 200));
    expect(await conError()).toEqual([]);
  });
});
