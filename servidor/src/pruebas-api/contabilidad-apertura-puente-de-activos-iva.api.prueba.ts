/**
 * CT-ORI-d: la puente de compras de activos sin derecho a crédito fiscal (con y sin cuenta propia para el IVA no
 * acreditable), antes y después del inicio, y el enlace que falta. Cada empresa es independiente.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { importarExcel, libroConFilas } from './soporte/apertura-por-api.js';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY, instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import {
  armar,
  cambioDeLaPuente,
  capitalizarLinea,
  comprar,
  enlazar,
  exigir,
  notaDeCredito,
  prepararPuente,
  puente,
  puenteEnLaPrevia,
  type EmpresaDePuente,
} from './soporte/escenario-de-puente-de-activos.js';

const entorno = usarEntornoApi();
beforeAll(() => void instalarDestinoFalso());

/** Capitaliza la factura y aplica la nota al mismo activo: lo que la puente del mayor cambia. */
const capitalizarConNota = (p: EmpresaDePuente, lineaId: string, lineaDeLaNota: string) =>
  cambioDeLaPuente(p, async () => {
    const { activoId } = await capitalizarLinea(p, { lineaId, monto: '11200.00' });
    await capitalizarLinea(p, { lineaId: lineaDeLaNota, monto: '-2240.00', activoId });
  });

describe.each([
  { caso: 'sin cuenta propia para el IVA no acreditable', usuario: 'puentepequeno', conCuentaPropia: false },
  { caso: 'con cuenta propia para el IVA no acreditable', usuario: 'puentepequenopropia', conCuentaPropia: true },
])('pequeño contribuyente $caso', ({ usuario, conCuentaPropia }) => {
  let p: EmpresaDePuente;
  const diciembre = { lineaId: '', lineaDeLaNota: '' };

  beforeAll(async () => {
    p = await prepararPuente(entorno, usuario, { regimenIva: 'pequeno_contribuyente' });
    if (conCuentaPropia) await enlazar(p, 'iva_no_acreditable', { cuentaId: p.cuentas.ivaNoAcreditable });
    const { documentoId, lineaId } = await comprar(p, { fecha: '2025-12-11' });
    Object.assign(diciembre, { lineaId, lineaDeLaNota: await notaDeCredito(p, documentoId) });
  });

  it('la apertura trae el costo completo con el IVA dentro y la puente termina en cero', async () => {
    expect(await puenteEnLaPrevia(p)).toBe(1_120_000 + 1_120_000 - 224_000);
    exigir(await armar(p));
    expect(await puente(p)).toBe(2_016_000);

    await capitalizarLinea(p, { lineaId: p.lineaPrevia, monto: '11200.00' });
    await capitalizarConNota(p, diciembre.lineaId, diciembre.lineaDeLaNota);
    expect(await puente(p)).toBe(0);
  });

  it('una factura y su nota posteriores al inicio cargan y abonan la puente por el costo completo', async () => {
    let lineaId = '';
    let lineaDeLaNota = '';
    const cambio = await cambioDeLaPuente(p, async () => {
      const factura = await comprar(p, { fecha: HOY });
      lineaId = factura.lineaId;
      lineaDeLaNota = await notaDeCredito(p, factura.documentoId, { fecha: HOY });
    });

    expect(cambio).toBe(1_120_000 - 224_000);
    expect(await capitalizarConNota(p, lineaId, lineaDeLaNota)).toBe(-896_000);
    expect(await saldoDeLaCuenta(p.cuentas.ivaNoAcreditable)).toBe(0);
  });
});

describe('factura de diciembre registrada con la apertura ya armada', () => {
  let p: EmpresaDePuente;
  const carga = (accion: 'cerrar' | 'reabrir') =>
    p.e.cuenta.propietario.post(`/api/empresas/${p.e.cuenta.empresaId}/carga-inicial/${accion}`, { motivo: 'Rearmar' });
  const rearmar = async () => {
    exigir(await carga('reabrir'));
    exigir(await carga('cerrar'));
  };

  beforeAll(async () => {
    p = await prepararPuente(entorno, 'puentetarde', { sinCompraPrevia: true });
  });

  it('sin movimientos no hay línea, desglose ni aviso', async () => {
    expect(await puenteEnLaPrevia(p)).toBe(0);
    expect(await puente(p)).toBe(0);
  });

  it('lleva su partida y, al rearmar, la línea entra una sola vez y termina en cero', async () => {
    let lineaId = '';
    expect(await cambioDeLaPuente(p, async () => (lineaId = (await comprar(p)).lineaId))).toBe(1_000_000);

    await rearmar();

    expect(await puente(p)).toBe(1_000_000);
    expect(await cambioDeLaPuente(p, () => capitalizarLinea(p, { lineaId, monto: '10000.00' }))).toBe(-1_000_000);
    expect(await puente(p)).toBe(0);
  });

  it('ya capitalizada, la apertura rearmada trae el costo completo y la capitalización lo saca', async () => {
    const { lineaId } = await comprar(p);
    await capitalizarLinea(p, { lineaId, monto: '10000.00' });
    expect(await puente(p)).toBe(0);

    await rearmar();

    expect(await puente(p)).toBe(0);
  });
});

describe('la apertura sin el enlace de la puente', () => {
  let p: EmpresaDePuente;

  beforeAll(async () => {
    p = await prepararPuente(entorno, 'puentesinenlace', { sinPuente: true });
  });

  it('la puente solo admite cuentas de propiedad, planta y equipo u otros activos, también por Excel', async () => {
    const { propietario } = p.e.cuenta;
    const ruta = '/api/contabilidad/enlaces';
    const deEfectivo = { llave: null, cuentaId: p.cuentas.proveedores };

    const directo = await propietario.put(`${ruta}/puente_compras_de_activos`, deEfectivo);
    const filas = [{ Rol: 'Puente de compras de activos', Cuenta: '1.3' }];
    const contenido = await libroConFilas(propietario, ruta, filas);
    const importado = await importarExcel(propietario, ruta, { contenido, ensayo: false });

    exigir(directo, 400);
    expect(directo.cuerpo.error.mensaje).toContain('Propiedad, planta y equipo, Otros activos');
    expect(importado.cuerpo.guardado).toBe(false);
    expect(importado.cuerpo.errores).toHaveLength(1);
  });

  it('no se arma y lo dice; con el enlace, sí', async () => {
    const sinEnlace = await armar(p);

    exigir(sinEnlace, 422);
    expect(sinEnlace.cuerpo.error.codigo).toBe('apertura_sin_enlace');

    await enlazar(p, 'puente_compras_de_activos', { cuentaId: p.cuentas.puente });
    exigir(await armar(p));
    expect(await puente(p)).toBe(1_000_000);
  });
});
