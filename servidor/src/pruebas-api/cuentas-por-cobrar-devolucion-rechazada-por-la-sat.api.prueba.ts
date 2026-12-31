/** FEL-C18B: la nota de una devolución que la SAT rechaza; la mercadería volvió, así que solo se mantiene o se repite. */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { certificadaDe, rechazarEnLaSat } from './ventas-con-aceptacion.soporte.js';
import type { EscenarioConCertificador } from './ventas-con-certificador.soporte.js';
import { usarDevolucionesCertificadas } from './ventas-devolver-certificada.escenario.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
const certificadas = usarDevolucionesCertificadas(entorno);

let e: EscenarioConCertificador;

beforeAll(async () => {
  certificadas.motorNuevo();
  e = await certificadas.preparar('devolucionrechazada');
});

const rechazadasDe = async (ventaId: string) => (await e.dueno.get(`${VENTAS}/${ventaId}/notas-rechazadas`)).cuerpo;

const notasDelLibro = () =>
  comoPropietario<{ estado: string }>(
    `select estado from libro_de_ventas.documentos where empresa_id = $1 and tipo = 'nota_de_credito'
      order by creado_en`,
    [e.cuenta.empresaId],
  );

describe('la nota de una devolución rechazada por la SAT', () => {
  it('se mantiene la devolución y se emite otra, sin volver a mover nada', async () => {
    const venta = await certificadas.aNit();
    const devuelta = await certificadas.devolver(venta.id, certificadas.pedido(venta.lineaId, '2'));
    expect(devuelta.cuerpo, JSON.stringify(devuelta.cuerpo)).toMatchObject({ estado: 'pedida' });
    await certificadas.trabajar();
    const [tramite] = await comoPropietario<{ id: string }>(
      'select id from cuentas_por_cobrar.tramites_fel where venta_id = $1',
      [venta.id],
    );
    await rechazarEnLaSat(e, (await certificadaDe(tramite!.id)).id);

    const [rechazada] = await rechazadasDe(venta.id);
    expect(rechazada).toMatchObject({ origen: 'devolucion', decisiones: ['mantener'], puedeEmitirOtra: true });
    expect(await notasDelLibro()).toEqual([{ estado: 'anulado' }]);
    const ruta = `${VENTAS}/${venta.id}/devoluciones-rechazadas/${rechazada.id}`;
    const emitida = await e.dueno.post(`${ruta}/emitir`, {});
    expect(emitida.estado, JSON.stringify(emitida.cuerpo)).toBe(204);
    await certificadas.trabajar();

    expect(await rechazadasDe(venta.id)).toMatchObject([{ reemplazadaPor: expect.any(String), errorDeLaNueva: null }]);
    expect(await notasDelLibro()).toEqual([{ estado: 'anulado' }, { estado: 'vigente' }]);
  });
});
