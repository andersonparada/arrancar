import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  CajaSinBodega,
  FaltaSaberSiVolvio,
  RequiereInventarios,
  SinExistencia,
  UsuarioSinBodegaDeLaCaja,
} from '../../../dominio/errores-de-descarga.js';
import { Caja } from '../../../dominio/caja.js';
import { EscenarioDeVentasEnMemoria } from '../../../pruebas/escenario-de-ventas.js';
import { hashDeAutorizacionDeVenta } from '../../apoyo/ventas/hashes-de-venta.js';
import type { DestinoDeLaMercaderia } from '../../../dominio/descarga-de-venta.js';
import type { SolicitudDeVenta } from '../../dto/venta.dto.js';

const BODEGA = randomUUID();
let e: EscenarioDeVentasEnMemoria;
let refresco: string;
let agua: string;

/** Un artículo de Q10 con su producto en el catálogo. */
function articulo(): string {
  const id = randomUUID();
  e.catalogar(e.producto(id, 1000, { tipo: 'articulo', descarga: 'existencia', articuloId: `art-${id}` }));
  return id;
}

async function cajaCon(bodegaId: string | null) {
  const caja = Caja.crear(e.empresa, { nombre: randomUUID(), localidadId: null, bodegaId, activa: true });
  await e.cajas.agregar(caja);
  e.cajaId = caja.id.valor;
}

beforeEach(async () => {
  e = await new EscenarioDeVentasEnMemoria().preparar();
  e.paraVender.inventarios = true;
  e.paraVender.funcionesDeLaEmpresa!.controlDeExistencias = true;
  e.inventarios.bodegas.set(BODEGA, 'Tienda');
  await cajaCon(BODEGA);
  refresco = articulo();
  agua = articulo();
});

const lineas = (...productos: string[]) =>
  productos.map((productoId) => ({ productoId, cantidad: '2', descuento: null }));

const vender = (productos: string[], cambios: Partial<SolicitudDeVenta> = {}) =>
  e.registrar.ejecutar(
    e.operador,
    e.solicitud({
      lineas: lineas(...productos),
      pagos: [
        {
          medioId: e.efectivoId,
          monto: `${productos.length * 20}.00`,
          recibido: null,
          referencia: null,
          bancoDelCheque: null,
        },
      ],
      ...cambios,
    }),
  );

const estados = (venta: { lineas: { estadoDeDescarga: string }[] }) => venta.lineas.map((l) => l.estadoDeDescarga);
const articuloDe = (producto: string) => `art-${producto}`;

describe('RegistrarVenta con descarga', () => {
  it('manda una sola orden con la venta como origen y guarda el documento y los costos', async () => {
    const venta = await vender([refresco, agua]);

    expect(e.inventarios.salidas).toEqual([
      {
        origenId: venta.id,
        bodegaId: BODEGA,
        fecha: '2026-11-20',
        renglones: [
          { articuloId: articuloDe(refresco), loteId: null, cantidad: '2' },
          { articuloId: articuloDe(agua), loteId: null, cantidad: '2' },
        ],
      },
    ]);
    expect(estados(venta)).toEqual(['hecha', 'hecha']);
    expect(e.ventas.guardadas[0]).toMatchObject({ costoAlRegistrar: '2.00' });
    expect(e.ventas.guardadas[0]!.documentoDeInventarioId).not.toBeNull();
  });

  it('lo que no tiene existencia queda por descargar y lo demás sale en la misma orden', async () => {
    e.inventarios.sinExistencia.add(articuloDe(agua));

    const venta = await vender([refresco, agua]);

    expect(estados(venta)).toEqual(['hecha', 'pendiente']);
    expect(e.inventarios.salidas).toHaveLength(1);
    expect(e.inventarios.salidas[0]!.renglones).toHaveLength(1);
  });

  it('con «bloquear», la venta sin existencia no se guarda', async () => {
    e.controles.controles.sinExistencia = 'bloquear';
    e.inventarios.sinExistencia.add(articuloDe(agua));

    await expect(vender([refresco, agua])).rejects.toThrow(SinExistencia);
    expect(e.ventas.guardadas).toHaveLength(0);
  });

  it('pide bodega en la caja y que quien vende la vea', async () => {
    await cajaCon(null);
    await expect(vender([refresco])).rejects.toThrow(CajaSinBodega);

    await cajaCon(randomUUID());
    await expect(vender([refresco])).rejects.toThrow(UsuarioSinBodegaDeLaCaja);
  });

  it('sin Inventarios o con el control apagado no se ofrece lo que descarga, y un servicio sí', async () => {
    e.paraVender.inventarios = false;

    await expect(vender([refresco])).rejects.toThrow(RequiereInventarios);
    await expect(e.registrar.ejecutar(e.operador, e.solicitud())).resolves.toMatchObject({ estado: 'vigente' });
    expect(e.inventarios.salidas).toHaveLength(0);
  });
});

async function anular(ventaId: string, mercaderia?: DestinoDeLaMercaderia) {
  const { id: autorizacionId } = await e.autorizaciones.emitir({
    empresaId: e.operador.empresaId,
    accion: 'anular_venta',
    cajaId: e.cajaId,
    solicitadaPor: e.operador.usuarioId,
    autorizadaPor: randomUUID(),
    autoaprobada: false,
    hashDeOperacion: hashDeAutorizacionDeVenta({
      accion: 'anular_venta',
      cajaId: e.cajaId,
      referencia: ventaId,
      montoEnCentavos: 2000,
    }),
    monto: '20.00',
  });
  return e.anular.ejecutar(e.operador, { ventaId, motivo: 'Error', autorizacionId, mercaderia });
}

describe('AnularVenta con mercadería', () => {
  beforeEach(() => e.darPermisos('cuentas-por-cobrar.ventas.anular'));

  it('pregunta si volvió', async () => {
    const venta = await vender([refresco]);

    await expect(anular(venta.id)).rejects.toThrow(FaltaSaberSiVolvio);
  });

  it('si volvió, anula la salida desde su origen', async () => {
    const venta = await vender([refresco]);

    const anulada = await anular(venta.id, { volvio: true, causa: null });

    expect(e.inventarios.anulaciones).toEqual([{ origenId: venta.id, motivo: 'Error' }]);
    expect(estados(anulada)).toEqual(['revertida']);
    expect(anulada.avisos).toEqual([]);
  });

  it('con el mes cerrado, devuelve con fecha de hoy', async () => {
    const venta = await vender([refresco]);
    e.inventarios.mesCerrado = true;

    await anular(venta.id, { volvio: true, causa: null });

    expect(e.inventarios.devoluciones).toMatchObject([{ origenId: venta.id, fecha: '2026-11-20' }]);
  });

  it('una merma no devuelve la existencia y lo avisa', async () => {
    const venta = await vender([refresco]);

    const anulada = await anular(venta.id, { volvio: false, causa: 'merma' });

    expect(e.inventarios.anulaciones).toHaveLength(0);
    expect(estados(anulada)).toEqual(['hecha']);
    expect(anulada.avisos).toEqual([
      expect.stringContaining('todavía figura en Inventarios'),
      expect.stringContaining('num. 7'),
    ]);
    expect(e.auditoria.entradas.at(-1)).toMatchObject({
      anterior: { mercaderia: { volvio: false, causa: 'merma', causaConcreta: 'sin_causa_exceptuada' } },
    });
  });

  it.each([
    ['retiro_del_dueno', 'num. 6'],
    ['donacion', 'num. 9'],
    ['muestra', 'num. 9'],
  ] as const)('la salida especial «%s» cita su numeral', async (causaConcreta, numeral) => {
    const venta = await vender([refresco]);

    const anulada = await anular(venta.id, { volvio: false, causa: 'salida_especial', causaConcreta });

    expect(anulada.avisos![1]).toContain(numeral);
  });

  it('pide la causa concreta de la salida especial y no admite la de otra causa', async () => {
    const venta = await vender([refresco]);

    await expect(anular(venta.id, { volvio: false, causa: 'salida_especial' })).rejects.toThrow(FaltaSaberSiVolvio);
    await expect(anular(venta.id, { volvio: false, causa: 'merma', causaConcreta: 'muestra' })).rejects.toThrow(
      FaltaSaberSiVolvio,
    );
  });
});
