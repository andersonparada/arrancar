/**
 * CXC-8: castigar un saldo incobrable, recuperarlo y cobrarlo, anular ambos, el archivo del respaldo, sus reportes, la
 * auditoría, los permisos y la cartera apagada. La empresa no lleva Contabilidad, Inventarios ni caja.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { auditoriaDe, fijar } from './soporte/cuentas-por-cobrar-funciones.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA as RUTA } from './soporte/escenario-de-cobros.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { crearImagenPng } from './soporte/imagenes.js';

const entorno = usarEntornoApi();
const CASTIGOS = `${RUTA}/castigos`;
let e: EscenarioDeCobrosApi;
let facturaId: string;
let castigoId: string;

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'cobroscxccastigos');
  facturaId = (await e.facturar('1120.00')).id;
});

const saldo = async () => (await e.documento(facturaId)).saldo as string;
const castigar = (monto: string) =>
  e.propietario.post(CASTIGOS, {
    cargoId: facturaId,
    monto,
    causa: 'gestion_agotada',
    motivo: 'No contesta',
    respaldo: 'Tres cartas de cobro',
  });
const reporte = async (ruta: string) => (await e.propietario.get(`${RUTA}/reportes/${ruta}`)).cuerpo;
const ok = <T extends { estado: number; cuerpo: any }>(respuesta: T, estado = 200) => {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
  return respuesta.cuerpo;
};

describe('castigar', () => {
  it('propone el saldo, castiga con avisos y baja lo que se debe', async () => {
    const propuesta = ok(await e.propietario.get(`${CASTIGOS}/propuesta?cargoId=${facturaId}`));
    expect(propuesta).toMatchObject({ saldo: await saldo() });

    const antes = Number(await saldo());
    const castigo = ok(await castigar('1000.00'), 201);
    castigoId = castigo.id;
    expect(castigo).toMatchObject({ monto: '1000.00', clase: 'formal', estado: 'vigente', tieneArchivo: false });
    expect(castigo.avisos[0]).toMatch(/no cambia el Libro de ventas/);
    expect(Number(await saldo())).toBe(antes - 1000);
    expect((await castigar('5000.00')).cuerpo.error.codigo).toBe('castigo_excede_el_saldo');
  });

  it('guarda el archivo del respaldo, lo reemplaza y lo abre solo por su ruta', async () => {
    const subir = async () =>
      ok(await e.propietario.subirImagen('POST', `${CASTIGOS}/${castigoId}/archivo`, await crearImagenPng(80, 60)));
    expect((await subir()).tieneArchivo).toBe(true);
    await subir();
    const archivos = await comoPropietario<{ id: string }>(
      `select id from core.archivos where recurso_dueno = 'cuentas-por-cobrar.castigos'`,
      [],
    );
    expect(archivos).toHaveLength(1);
    const abierto = await e.propietario.get(`${CASTIGOS}/${castigoId}/archivo`);
    expect(abierto.estado).toBe(200);
    expect(abierto.cabeceras['cache-control']).toBe('private, no-store');
    expect((await e.propietario.get(`/api/archivos/${archivos[0]!.id}`)).estado).toBe(404);
  });

  it('recuperar reabre el saldo, que se cobra, y ya cobrado no se anula', async () => {
    const antes = Number(await saldo());
    const recuperado = ok(
      await e.propietario.post(`${CASTIGOS}/${castigoId}/recuperaciones`, { monto: '300.00', motivo: 'Abonó' }),
      201,
    );
    expect(recuperado).toMatchObject({ recuperado: '300.00' });
    expect(Number(await saldo())).toBe(antes + 300);
    const recuperacionId = recuperado.recuperaciones[0].id as string;
    const cobro = ok(
      await e.cobrar({
        forma: 'deposito',
        medio: 'transferencia',
        monto: (antes + 300).toFixed(2),
        cuentaBancariaId: e.cuentaBancariaId,
        aplicaciones: [{ cargoId: facturaId, monto: (antes + 300).toFixed(2) }],
      }),
      201,
    );
    const ruta = `${RUTA}/recuperaciones/${recuperacionId}/anular`;
    const rechazada = await e.propietario.post(ruta, { motivo: 'Error' });
    expect(rechazada.cuerpo.error.codigo).toBe('recuperacion_ya_cobrada');
    expect((await e.propietario.post(`${CASTIGOS}/${castigoId}/anular`, { motivo: 'x' })).cuerpo.error.codigo).toBe(
      'castigo_con_recuperaciones',
    );

    const castigos = await reporte(`castigos?desde=${HOY}&hasta=${HOY}`);
    expect(castigos.totales).toMatchObject({ castigado: '1000.00', recuperado: '300.00' });
    const estado = await reporte(`estado-de-cuenta?clienteId=${e.clienteId}`);
    expect(estado.lineas.map((l: any) => l.concepto)).toEqual(expect.arrayContaining(['castigo', 'recuperacion']));

    ok(await e.propietario.post(`${RUTA}/cobros/${cobro.id}/anular`, { motivo: 'Error' }));
    ok(await e.propietario.post(ruta, { motivo: 'No era' }));
  });

  it('anular devuelve la deuda y deja rastro en la auditoría', async () => {
    const antes = Number(await saldo());
    const anulado = ok(await e.propietario.post(`${CASTIGOS}/${castigoId}/anular`, { motivo: 'Sí pagará' }));
    expect(anulado).toMatchObject({ estado: 'anulado', motivoDeAnulacion: 'Sí pagará' });
    expect(Number(await saldo())).toBe(antes + 1000);
    const lista = ok(await e.propietario.get(`${CASTIGOS}?cargoId=${facturaId}`));
    expect(lista.total).toBe(1);
    const rastros = await auditoriaDe('cuentas-por-cobrar.castigos', e.escenario.cuenta.empresaId);
    expect(rastros.map((r) => r.accion)).toEqual(['adjuntar', 'adjuntar', 'anular', 'anular']);
    expect(rastros[0]!.anterior).toEqual({ habiaArchivo: false, archivo: null });
    expect(rastros[1]!.anterior).toMatchObject({
      habiaArchivo: true,
      archivo: { huella: expect.stringMatching(/^[0-9a-f]{64}$/), tipo: 'image/webp', subidoPor: expect.any(String) },
    });
    expect(Object.keys(rastros[1]!.anterior.archivo)).not.toContain('rutaOriginal');
  });
});

describe('permisos y funciones', () => {
  it('quien solo ve no castiga, ni anula, ni recupera', async () => {
    const lector = await crearUsuarioConPermisos(entorno, e.escenario.cuenta, {
      nombres: 'Lucía',
      apellidos: 'Castigos',
      permisos: ['cuentas-por-cobrar.castigos.ver'],
    });
    expect((await lector.get(CASTIGOS)).estado).toBe(200);
    for (const ruta of [CASTIGOS, `${CASTIGOS}/${castigoId}/anular`, `${CASTIGOS}/${castigoId}/recuperaciones`]) {
      const cuerpo = { cargoId: facturaId, monto: '1.00', causa: 'otra', motivo: 'm', respaldo: 'r' };
      expect((await lector.post(ruta, cuerpo)).estado).toBe(403);
    }
  });

  it('con la cartera apagada no se castiga, pero se sigue viendo', async () => {
    const { empresaId } = e.escenario.cuenta;
    await fijar(empresaId, 'credito = false, cartera = false');
    const rechazado = await castigar('10.00');
    expect(rechazado.estado).toBeGreaterThanOrEqual(400);
    expect(rechazado.cuerpo.error.codigo).toBe('cartera_no_disponible');
    expect((await e.propietario.get(`${CASTIGOS}/${castigoId}`)).estado).toBe(200);
    await fijar(empresaId, 'credito = true, cartera = true');
  });
});
