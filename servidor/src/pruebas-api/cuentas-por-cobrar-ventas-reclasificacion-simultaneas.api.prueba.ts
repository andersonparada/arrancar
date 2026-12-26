/** VCJ-4j: dos operaciones a la vez y el negocio de una sola persona, que anula y autoriza. */
import { beforeAll, describe, expect, it } from 'vitest';
import { hashDeAutorizacionDeVenta } from '../modulos/cuentas-por-cobrar/aplicacion/apoyo/ventas/hashes-de-venta.js';
import { AUTORIZACIONES, autorizarVenta, VENTAS } from './ventas-y-cobros.soporte.js';
import {
  anularConMerma,
  articuloALaVenta,
  darPermiso,
  existenciaDe,
  huellaDeMerma,
  prepararDescarga,
  vender,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { AJUSTES, registrarAjuste } from './soporte/escenario-de-ajustes.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { CONTRASENA_DE_PRUEBA } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let e: EscenarioConDescarga;

beforeAll(async () => {
  e = await prepararDescarga(entorno, 'Simultaneas');
  await darPermiso(e, e.encargadoId, 'inventarios.ajustes.aprobar');
});

async function ventaConMercaderia() {
  const { articuloId, productoId } = await articuloALaVenta(e, 10);
  return { articuloId, venta: (await vender(e, [productoId])).cuerpo };
}

describe('a la vez', () => {
  it('dos anulaciones de la misma venta: una sola reclasifica', async () => {
    const { articuloId, venta } = await ventaConMercaderia();
    const primera = await autorizarVenta(e, huellaDeMerma(venta));
    const segunda = await autorizarVenta(e, huellaDeMerma(venta));

    const respuestas = await Promise.all([
      anularConMerma(e, venta, { autorizacionId: primera }),
      anularConMerma(e, venta, { autorizacionId: segunda }),
    ]);

    expect(respuestas.filter((r) => r.estado === 200)).toHaveLength(1);
    expect(await existenciaDe(articuloId)).toBe(8);
  });

  it('dos ventas anuladas y un ajuste registrado a la vez no se traban ni repiten número', async () => {
    const uno = await ventaConMercaderia();
    const dos = await ventaConMercaderia();
    const permisos = [
      await autorizarVenta(e, huellaDeMerma(uno.venta)),
      await autorizarVenta(e, huellaDeMerma(dos.venta)),
    ];

    const [a, b, ajuste] = await Promise.all([
      anularConMerma(e, uno.venta, { autorizacionId: permisos[0]! }),
      anularConMerma(e, dos.venta, { autorizacionId: permisos[1]! }),
      registrarAjuste(e.cuenta.propietario, {
        bodegaId: e.bodegaId,
        fecha: HOY,
        lineas: [{ articuloId: uno.articuloId, cantidad: '-1' }],
      }),
    ]);

    expect([a.estado, b.estado, ajuste.estado]).toEqual([200, 200, 201]);
    const numeros = [a, b].map((r) => r.cuerpo.documentosDeInventario[0].numero).concat(ajuste.cuerpo.numero);
    expect(new Set(numeros).size).toBe(3);
  });
});

describe('negocio de una sola persona', () => {
  it('anula y autoriza la misma: el ajuste queda autoaprobado, también en el reporte, y ella lo anula', async () => {
    for (const id of [e.vendedorId, e.encargadoId]) {
      await comoPropietario('delete from core.usuario_roles where usuario_id = $1', [id]);
      await comoPropietario('delete from core.usuario_permisos where usuario_id = $1', [id]);
      // Como si nunca los hubieran tenido: un permiso que desaparece sin rastro bloquea la autoaprobación (VU-P8).
      await comoPropietario('delete from core.auditoria where registro_id = $1', [id]);
    }
    const dueno = e.cuenta.propietario;
    const { productoId } = await articuloALaVenta(e, 10);
    const venta = (
      await dueno.post(VENTAS, {
        ...{ cajaId: e.cajaId, formaId: e.formaId, claveDeIdempotencia: crypto.randomUUID() },
        lineas: [{ productoId, cantidad: '2' }],
        pagos: [{ medioId: e.medios.efectivo, monto: '20.00' }],
      })
    ).cuerpo;
    const { usuario } = (await dueno.get('/api/sesion')).cuerpo.usuario;
    const autorizacion = await dueno.post(AUTORIZACIONES, {
      cajaId: e.cajaId,
      accion: 'anular_venta',
      usuario,
      contrasena: CONTRASENA_DE_PRUEBA,
      monto: venta.total,
      hashDeOperacion: hashDeAutorizacionDeVenta({ ...huellaDeMerma(venta), cajaId: e.cajaId }),
    });

    const anulada = await anularConMerma(e, venta, {
      autorizacionId: autorizacion.cuerpo.autorizacionId,
      quien: dueno,
    });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    const { ajusteId } = anulada.cuerpo.documentosDeInventario[0];
    expect((await dueno.get(`${AJUSTES}/${ajusteId}`)).cuerpo.autoaprobada).toBe(true);
    const reporte = await dueno.get(`/api/inventarios/reportes/ajustes-y-faltantes?desde=${HOY}&hasta=${HOY}`);
    expect(JSON.stringify(reporte.cuerpo)).toContain('(autoaprobada)');
    expect((await dueno.post(`${AJUSTES}/${ajusteId}/anular`, { motivo: 'Apareció' })).estado).toBe(200);
  });
});
