/**
 * CT-ORI-i: con la apertura sin armar no se imprime ningún libro en definitivo; la copia sí. Las pruebas van en orden.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import { empresaConModulosDeApertura, iniciarContabilidadDeApertura } from './soporte/escenario-de-apertura-api.js';
import * as carga from './soporte/escenario-de-carga-y-modulos.js';

const RUTA = '/api/contabilidad/impresiones';
const LIBROS = [
  ['diario', 3],
  ['mayor', 3],
  ['estados_financieros', 3],
  ['inventarios', 13],
] as const;
const entorno = usarEntornoApi();
let e: carga.EmpresaConApertura;

const intentos = () =>
  Promise.all(
    LIBROS.map(([libro, hastaMes]) =>
      e.propietario.post(RUTA, { libro, ejercicio: 2026, desdeMes: 1, hastaMes, modo: 'detallado' }),
    ),
  );

async function esperarRechazoSinRastro() {
  for (const intento of await intentos()) {
    expect(intento.estado, JSON.stringify(intento.cuerpo)).toBe(422);
    expect(intento.cuerpo.error.codigo).toBe('apertura_sin_armar');
  }
  const [rastro] = await consultar<{ n: number }>(
    `select ((select count(*) from contabilidad.impresiones where empresa_id = $1)
       + (select count(*) from contabilidad.periodos where empresa_id = $1 and estado = 'definitivo')
       + (select count(*) from contabilidad.folios where empresa_id = $1 and ultimo_folio > 0))::int as n`,
    [e.empresaId],
  );
  expect(rastro!.n).toBe(0);
}

beforeAll(async () => {
  e = await carga.empresaConApertura(entorno, 'ctimpresionsinarmar', { cerrada: false });
});

describe('los libros con la apertura sin armar', () => {
  it('con la carga abierta se rechazan los cuatro y la copia sale', async () => {
    await esperarRechazoSinRastro();

    const copia = await e.propietario.get(`${RUTA}/copia?libro=diario&ejercicio=2026&desdeMes=1&hastaMes=3`);
    expect(copia.estado, JSON.stringify(copia.cuerpo)).toBe(200);
    expect((copia.cuerpo as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('con la apertura cancelada se rechazan otra vez', async () => {
    carga.esperar(await carga.cerrar(e));
    carga.esperar(await carga.reabrir(e));

    await esperarRechazoSinRastro();
  });

  it('también si armar falló por falta de enlaces', async () => {
    e = await empresaSinEnlaces();
    const armado = await carga.armar(e);
    expect(armado.cuerpo.error.codigo).toBe('apertura_sin_enlace');

    const intento = await e.propietario.post(RUTA, {
      libro: 'diario',
      ejercicio: 2026,
      desdeMes: 7,
      hastaMes: 9,
      modo: 'detallado',
    });

    expect(intento.cuerpo.error.codigo).toBe('apertura_sin_armar');
  });
});

/** Inicio posterior con la carga cerrada y saldos, sin enlazar las cuentas de la apertura. */
async function empresaSinEnlaces(): Promise<carga.EmpresaConApertura> {
  const empresa = await empresaConModulosDeApertura(entorno, 'ctimpresionsinenlace');
  const saldo = await empresa.propietario.put(`/api/bancos/saldos-iniciales/${empresa.pagos.cuentaBancariaId}`, {
    saldoSegunEstadoDeCuenta: '1500.00',
  });
  carga.esperar(saldo);
  carga.esperar(await carga.cerrar(empresa));
  carga.esperar(await iniciarContabilidadDeApertura(empresa, { caso: 'posterior', fecha: '2026-07-01' }));
  // No se crean cuentas ni enlaces: eso es lo que le falta.
  return { ...empresa, cuentas: { proveedores: '', banco: '', puente: '', retenciones: '', capital: '' } };
}
