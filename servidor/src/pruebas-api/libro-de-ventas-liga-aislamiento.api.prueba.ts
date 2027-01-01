/** VCJ-9: quién puede ver y ligar una venta ya anotada, y qué rastro queda, contra PostgreSQL real. */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { configurarEmpresa, HOY } from './soporte/escenario-de-documentos.js';
import { RUTA_DOCUMENTOS_DE_VENTA as LIBRO } from './soporte/escenario-de-ventas.js';
import { conFactura, prepararConFactura, REGISTRAR_CON_FACTURA } from './ventas-con-factura.soporte.js';
import type { EscenarioConFactura } from './ventas-con-factura.soporte.js';
import {
  anularFactura,
  conceptoDelMaiz,
  facturaDeUnQuintal,
  PERMISO_TRANSCRIBIR,
  regularizacionesDe,
  sofiaEnOtraCaja,
  unQuintal,
} from './ventas-ligadas.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConFactura;
let conceptoId: string;

beforeAll(async () => {
  e = await prepararConFactura(entorno, 'ligaaislada');
  conceptoId = await conceptoDelMaiz(e);
});

const factura = (cambios: Record<string, unknown> = {}) => facturaDeUnQuintal(e, conceptoId, cambios);
const porLigar = `${LIBRO}/ventas-por-ligar`;

describe('sin permiso', () => {
  it('no liga ni anula: responde 403', async () => {
    const venta = await unQuintal(e);
    const pedido = conFactura(e, { total: '112.00', lineas: [], ventasAnotadas: [venta.id] });

    const ligar = await e.sinTranscribir.post(LIBRO, factura({ ventasAnotadas: [venta.id] }));
    const alVender = await e.sinTranscribir.post(REGISTRAR_CON_FACTURA, pedido);
    const ligada = await e.dueno.post(LIBRO, factura({ ventasAnotadas: [venta.id] }));
    const anular = await e.sinTranscribir.post(`${LIBRO}/${ligada.cuerpo.documento.id}/anular`, {
      causa: 'fel_anulada_en_la_sat',
      motivo: 'Anulada',
      fechaDeAnulacion: HOY,
    });

    expect([ligar.estado, alVender.estado, anular.estado]).toEqual([403, 403, 403]);
    expect(await regularizacionesDe(venta.id)).toEqual([{ vigente: true }]);
  });
});

describe('ligar, soltar y el número repetido', () => {
  it('deja en la auditoría qué factura y cuánto, al ligar y al soltar', async () => {
    const venta = await unQuintal(e);
    const pedido = factura({ ventasAnotadas: [venta.id] });
    const ligada = await e.dueno.post(LIBRO, pedido);
    await anularFactura(e, ligada.cuerpo.documento.id);

    const rastro = await comoPropietario<{ accion: string; anterior: Record<string, unknown> }>(
      `select a.accion, a.anterior from core.auditoria a
        where a.recurso = 'cuentas-por-cobrar.regularizaciones'
          and a.registro_id::text in (select regularizacion_id::text from cuentas_por_cobrar.regularizacion_ventas
            where venta_id = $1) order by a.accion`,
      [venta.id],
    );

    expect(rastro.map(({ accion }) => accion)).toEqual(['anular', 'confirmar']);
    expect(rastro[1]!.anterior).toMatchObject({ factura: `LG-${pedido.numero}`, totalCentavos: 11_200 });
  });

  it('un número ya registrado responde «repetido», nunca si hay una venta con ese total', async () => {
    const repetida = factura({ lineas: [{ conceptoDeIngresoId: conceptoId, total: '999.00' }] });
    expect((await e.dueno.post(LIBRO, repetida)).estado).toBe(201);
    await unQuintal(e);

    const tanteo = await e.dueno.post(LIBRO, { ...repetida, lineas: factura().lineas });

    expect(tanteo.cuerpo.error.codigo, JSON.stringify(tanteo.cuerpo)).toBe('documento_repetido');
  });

  it('dos registros a la vez ligan la venta una sola vez', async () => {
    const venta = await unQuintal(e, { fiado: true });

    const dos = await Promise.all(
      [factura(), factura()].map((pedido) => e.dueno.post(LIBRO, { ...pedido, ventasAnotadas: [venta.id] })),
    );

    expect(dos.map(({ estado }) => estado === 201).sort()).toEqual([false, true]);
    expect(await regularizacionesDe(venta.id)).toEqual([{ vigente: true }]);
  });
});

describe('quien no tiene la caja de la venta', () => {
  it('recibe lo mínimo, no la ve para elegirla y no junta dos', async () => {
    const ventas = [await unQuintal(e), await unQuintal(e, { fiado: true })];
    const sofia = await sofiaEnOtraCaja(e, ['libro-de-ventas.documentos.crear', PERMISO_TRANSCRIBIR]);

    const pregunta = await sofia.cliente.post(LIBRO, factura());
    const { detalles } = pregunta.cuerpo.error;
    const lista = await sofia.cliente.get(`${porLigar}?clienteId=${e.clienteId}&fecha=${HOY}`);
    const juntas = await sofia.cliente.post(
      LIBRO,
      factura({
        ventasAnotadas: ventas.map(({ id }) => id),
        lineas: [{ conceptoDeIngresoId: conceptoId, total: '224.00' }],
      }),
    );

    expect(detalles.ventas.length).toBeGreaterThan(0);
    expect(detalles.ventas.every(({ condicion }: { condicion: unknown }) => condicion === null)).toBe(true);
    expect(lista.cuerpo.ventas).toEqual([]);
    expect(lista.cuerpo.enOtraCaja).toBeGreaterThanOrEqual(2);
    expect(juntas.cuerpo.error.mensaje).toContain('cajas que usted ve');
  });
});

describe('otra empresa', () => {
  it('no ve la venta en la pregunta ni en la lista, y ligar su id responde «no encontrado»', async () => {
    const venta = await unQuintal(e);
    const hermana = await e.dueno.post('/api/empresas', { nombre: 'Hermana' });
    expect(hermana.estado, JSON.stringify(hermana.cuerpo)).toBe(201);
    await configurarEmpresa({ ...e.cuenta, propietario: e.dueno, empresaId: hermana.cuerpo.id });
    await e.dueno.put('/api/sesion/empresa-activa', { empresaId: hermana.cuerpo.id });

    const lista = await e.dueno.get(`${porLigar}?clienteId=${e.clienteId}&fecha=${HOY}`);
    const ligar = await e.dueno.post(LIBRO, factura({ ventasAnotadas: [venta.id] }));
    const concepto = await e.dueno.post('/api/libro-de-ventas/conceptos-de-ingreso', {
      ...{ nombre: 'Granos de la hermana', tipo: 'bien', activo: true },
    });
    const suyo = [{ conceptoDeIngresoId: concepto.cuerpo.id, total: '112.00' }];
    const sinContestar = await e.dueno.post(LIBRO, factura({ lineas: suyo }));
    await e.dueno.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });

    expect(lista.cuerpo.ventas).toEqual([]);
    expect(ligar.estado, JSON.stringify(ligar.cuerpo)).toBe(404);
    expect(sinContestar.estado, JSON.stringify(sinContestar.cuerpo)).toBe(201);
    expect(await regularizacionesDe(venta.id)).toEqual([]);
  });
});
