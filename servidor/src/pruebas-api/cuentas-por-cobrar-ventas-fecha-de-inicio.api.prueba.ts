/**
 * VCJ-8, puntos 27 y 30-a: no se registra una venta entregada ni un pedido con anticipo de antes de la fecha de inicio,
 * en ninguna caja y con ningún permiso; el pedido sin anticipo sí.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cargaDe, fijarElInicio } from './soporte/escenario-de-saldos-de-clientes.js';
import { fijarTopeDeCobroDirecto, VENTAS, ventaDe } from './ventas-y-cobros.soporte.js';
import { deCien, funciones, nuevoCliente, pedidoCon, prepararVcj8, type EscenarioVcj8 } from './ventas-vcj8.soporte.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const INICIO = '2026-12-01';
const ANTES = '2026-11-28';
const VENDIDO = 'Lo vendido antes del 01/12/2026 (fecha de inicio) no se registra como venta:';
const FIADO = `${VENDIDO} lo que el cliente quedó debiendo se carga en Saldos iniciales.`;
const CONTADO = `${VENDIDO} ese dinero ya es parte de los saldos con que empezó la empresa.`;
const ANTICIPO =
  'El dinero recibido antes del 01/12/2026 (fecha de inicio) se carga en Saldos iniciales como saldo a favor.';
const REABRIR = ' Para cargarlo hay que reabrir la carga inicial.';

const entorno = usarEntornoApi();
let e: EscenarioVcj8;
let clienteId: string;

beforeAll(async () => {
  e = await prepararVcj8(entorno, 'VentasDeAntes');
  await fijarTopeDeCobroDirecto(entorno, e.cuenta.empresaId, 10_000);
  clienteId = await nuevoCliente(e, 'De Antes');
});

type Clase = 'anticipo' | 'contado' | 'credito' | 'mixto';

const CASOS: Record<Clase, () => Record<string, unknown>> = {
  anticipo: () => deCien(e, '40.00', pedidoCon(clienteId)),
  contado: () => deCien(e),
  credito: () => deCien(e, '', { clienteId, condicion: 'credito' }),
  mixto: () => deCien(e, '30.00', { clienteId, condicion: 'mixto' }),
};

const conFecha = (fecha: string) => ({ fecha, motivoDeRetrofecha: 'Se anotó en papel' });

const registrar = async (clase: Clase, { fecha, cajaId }: { fecha: string; cajaId?: string }) => {
  const directa = cajaId === e.cajaDirectaId;
  await funciones(e.cuenta.empresaId, { caja: !directa });
  return e.dueno.post(VENTAS, ventaDe(e, { ...CASOS[clase](), ...conFecha(fecha), ...(cajaId ? { cajaId } : {}) }));
};

const pedidoSinAnticipo = (cambios: Record<string, unknown> = {}) =>
  e.dueno.post(VENTAS, ventaDe(e, deCien(e, '', { ...pedidoCon(clienteId, { anticipo: undefined }), ...cambios })));

const rastro = async () =>
  (
    await comoPropietario<Record<string, number>>(
      `select (select count(*)::int from cuentas_por_cobrar.ventas where empresa_id = $1) ventas,
          (select count(*)::int from cuentas_por_cobrar.pagos_de_venta where empresa_id = $1) pagos,
          (select count(*)::int from cuentas_por_cobrar.cobros where empresa_id = $1) recibos,
          (select count(*)::int from cuentas_por_cobrar.documentos where empresa_id = $1) cargos,
          (select count(*)::int from core.registro_de_eventos where empresa_id = $1) eventos`,
      [e.cuenta.empresaId],
    )
  )[0]!;

const RECHAZOS: [Clase, string][] = [
  ['anticipo', ANTICIPO],
  ['contado', CONTADO],
  ['credito', FIADO],
  ['mixto', FIADO],
];

describe('sin fecha de inicio', () => {
  it('no hay límite', async () => {
    const respuesta = await registrar('contado', { fecha: ANTES });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  });
});

describe('con inicio el 01/12/2026', () => {
  beforeAll(async () => {
    await fijarElInicio(e.cuenta, INICIO);
  });

  it.each(RECHAZOS)('rechaza %s del 28/11 en las dos cajas, sin rastro', async (clase, mensaje) => {
    const antes = await rastro();

    const conTurno = await registrar(clase, { fecha: ANTES });
    const directa = await registrar(clase, { fecha: ANTES, cajaId: e.cajaDirectaId });

    for (const respuesta of [conTurno, directa]) {
      expect(respuesta.cuerpo.error, JSON.stringify(respuesta.cuerpo)).toMatchObject({
        ...{ codigo: 'fecha_anterior_al_inicio', mensaje },
        detalles: { campo: 'fecha' },
      });
    }
    expect(await rastro()).toEqual(antes);
  });

  // VCJ-8, punto 32: soporte no vende, sin importar la fecha ni la caja.
  it.each([ANTES, '2026-12-23'])('el superacceso no la registra con fecha %s, en ninguna caja', async (fecha) => {
    await funciones(e.cuenta.empresaId, { caja: true });
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
    const antes = await rastro();

    for (const cajaId of [e.cajaId, e.cajaDirectaId]) {
      const venta = ventaDe(e, { ...deCien(e), ...conFecha(fecha), cajaId });
      const respuesta = await entorno.soporte.post(VENTAS, venta);
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(403);
      expect(respuesta.cuerpo.error.codigo).toBe('superacceso_no_vende');
    }
    expect(await rastro()).toEqual(antes);
  });

  it('acepta el pedido sin anticipo de antes y todo lo del propio día de inicio', async () => {
    await funciones(e.cuenta.empresaId, { caja: true });
    const sinAnticipo = await pedidoSinAnticipo(conFecha(ANTES));
    expect(sinAnticipo.estado, JSON.stringify(sinAnticipo.cuerpo)).toBe(201);

    for (const [clase] of RECHAZOS) {
      const respuesta = await registrar(clase, { fecha: INICIO });
      expect(respuesta.estado, `${clase} ${JSON.stringify(respuesta.cuerpo)}`).toBe(201);
    }
  });
});

describe('con la carga cerrada', () => {
  beforeAll(async () => {
    await funciones(e.cuenta.empresaId, { caja: true });
    const cerrada = await e.dueno.post(`${cargaDe(e.cuenta)}/cerrar`, { motivo: 'Listo' });
    expect(cerrada.estado, JSON.stringify(cerrada.cuerpo)).toBeLessThan(300);
  });

  it('dice que hay que reabrirla, salvo de contado', async () => {
    for (const [clase, mensaje] of RECHAZOS) {
      const respuesta = await registrar(clase, { fecha: ANTES });
      expect(respuesta.cuerpo.error.mensaje, clase).toBe(clase === 'contado' ? mensaje : `${mensaje}${REABRIR}`);
    }
  });
});
