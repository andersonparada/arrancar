import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  CajaSinBodega,
  FaltaSaberSiVolvio,
  RequiereInventarios,
  SinExistencia,
  UsuarioSinBodegaDeLaCaja,
  FaltaElSoporte,
} from '../../../dominio/errores-de-descarga.js';
import { AutorizacionInvalida } from '../../../dominio/errores-de-turnos.js';
import { Caja } from '../../../dominio/caja.js';
import { EscenarioDeVentasEnMemoria } from '../../../pruebas/escenario-de-ventas.js';
import { hashDeAutorizacionDeVenta } from '../../apoyo/ventas/hashes-de-venta.js';
import { reclasificacionDe, type MercaderiaDeAnulacion } from '../../../dominio/descarga-de-venta.js';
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
          { articuloId: articuloDe(refresco), loteId: null, cantidad: '2', lineaDeOrigenId: expect.any(String) },
          { articuloId: articuloDe(agua), loteId: null, cantidad: '2', lineaDeOrigenId: expect.any(String) },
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

/** La autorización de otra persona, ligada a la venta y, si se reclasifica, a lo que pasó con la mercadería. */
async function autorizar(ventaId: string, mercaderia?: MercaderiaDeAnulacion): Promise<string> {
  const { id } = await e.autorizaciones.emitir({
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
      reclasificacion: reclasificacionDe(mercaderia ?? null),
    }),
    monto: '20.00',
  });
  return id;
}

async function anular(ventaId: string, mercaderia?: MercaderiaDeAnulacion) {
  const autorizacionId = await autorizar(ventaId, mercaderia);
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

  it('la salida de otro mes entra como devolución de hoy, aunque su mes siga abierto', async () => {
    const venta = await vender([refresco]);
    e.inventarios.fechaDeLaSalida = '2026-10-15';

    await anular(venta.id, { volvio: true, causa: null });

    expect(e.inventarios.anulaciones).toHaveLength(0);
    expect(e.inventarios.devoluciones).toMatchObject([{ origenId: venta.id, fecha: '2026-11-20' }]);
  });

  it('con el mes cerrado, devuelve con fecha de hoy', async () => {
    const venta = await vender([refresco]);
    e.inventarios.mesCerrado = true;

    await anular(venta.id, { volvio: true, causa: null });

    expect(e.inventarios.devoluciones).toMatchObject([{ origenId: venta.id, fecha: '2026-11-20' }]);
  });

  it('una merma reemplaza la salida por un ajuste aprobado por quien autorizó', async () => {
    const venta = await vender([refresco]);

    const anulada = await anular(venta.id, { volvio: false, causa: 'merma', soporteNumero: ' Acta 5 ' });

    expect(e.inventarios.anulaciones).toHaveLength(0);
    expect(e.reclasificacion.pedidos).toMatchObject([
      {
        origenes: [venta.id],
        fecha: '2026-11-20',
        motivo: 'Error',
        referencia: `Venta ${venta.numeroImpreso}`,
        hecho: { tipo: 'merma', causa: 'sin_causa_exceptuada', soporteNumero: 'Acta 5', soporteArchivoId: null },
      },
    ]);
    expect(e.reclasificacion.pedidos[0]!.autorizadoPor).not.toBe(e.operador.usuarioId);
    expect(estados(anulada)).toEqual(['revertida']);
    expect(anulada).toMatchObject({ destinoDeLaMercaderia: 'merma', causaDelDestino: 'sin_causa_exceptuada' });
    expect(anulada.avisos).toEqual(['Quedó en el ajuste 7 de Inventarios, marcado «Requiere factura».']);
    expect(e.auditoria.entradas.at(-1)).toMatchObject({
      anterior: { mercaderia: { causa: 'merma', soporteNumero: ' Acta 5 ', documentos: [{ clase: 'ajuste' }] } },
    });
  });

  // Los textos propios de Inventarios, tal cual (los produce su prueba `salida-especial-por-venta-anulada`).
  it.each([
    ['retiro_del_dueno', []],
    [
      'donacion',
      [
        'Algunas donaciones entre familiares pueden estar exentas del IVA: consulte a su contador antes de emitir la factura.',
      ],
    ],
    ['muestra', ['La muestra se entrega gratis, pero se trata como una donación: también requiere factura.']],
  ] as const)(
    'la salida especial «%s» suma a su aviso una sola instrucción de factura',
    async (causaConcreta, propios) => {
      e.reclasificacion.avisos = [...propios];
      const venta = await vender([refresco]);
      const mercaderia = { volvio: false, causa: 'salida_especial', causaConcreta, soporte: 'Acta 1' } as const;

      const anulada = await anular(venta.id, mercaderia);

      expect(anulada.avisos).toEqual([
        ...propios,
        'Requiere factura, con base no menor que su costo. Emítala y anote su número en la salida especial 8 de Inventarios.',
      ]);
    },
  );

  it('sin factura solo dice dónde quedó', async () => {
    const venta = await vender([refresco]);
    e.reclasificacion.requiereFactura = false;

    const anulada = await anular(venta.id, { volvio: false, causa: 'merma' });

    expect(anulada.avisos).toEqual(['Quedó en el ajuste 7 de Inventarios.']);
  });

  it('la salida especial pide su soporte escrito', async () => {
    const venta = await vender([refresco]);

    await expect(
      anular(venta.id, { volvio: false, causa: 'salida_especial', causaConcreta: 'muestra', soporte: ' ' }),
    ).rejects.toThrow(FaltaElSoporte);
    expect(e.reclasificacion.pedidos).toHaveLength(0);
  });

  it('una autorización pedida para otra causa no sirve', async () => {
    const venta = await vender([refresco]);
    const autorizacionId = await autorizar(venta.id, { volvio: false, causa: 'merma' });
    const otra = { volvio: false, causa: 'merma', causaConcreta: 'robo_o_hurto' } as const;

    await expect(
      e.anular.ejecutar(e.operador, { ventaId: venta.id, motivo: 'Error', autorizacionId, mercaderia: otra }),
    ).rejects.toThrow(AutorizacionInvalida);
  });

  it('pide la causa concreta de la salida especial y no admite la de otra causa', async () => {
    const venta = await vender([refresco]);

    await expect(anular(venta.id, { volvio: false, causa: 'salida_especial' })).rejects.toThrow(FaltaSaberSiVolvio);
    await expect(anular(venta.id, { volvio: false, causa: 'merma', causaConcreta: 'muestra' })).rejects.toThrow(
      FaltaSaberSiVolvio,
    );
  });
});
