import { ProduccionEnMemoria } from '../../../pruebas/dobles-de-produccion.js';
import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { Caja } from '../../../dominio/caja.js';
import { EscenarioDeVentasEnMemoria } from '../../../pruebas/escenario-de-ventas.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';
import type { LineaPorDescargar } from '../../dto/por-descargar.dto.js';
import type { PendientesDeDescarga } from '../../puertos/puertos-de-pendientes.js';
import { ResponderRevisionDelCierre } from '../../manejadores/responder-revision-del-cierre.js';
import { DescargarPendientes } from './descargar-pendientes.js';

const BODEGA = randomUUID();

class PendientesEnMemoria implements PendientesDeDescarga {
  readonly lineas = new Map<string, LineaPorDescargar>();
  readonly descargadas: string[] = [];

  async listar(): Promise<LineaPorDescargar[]> {
    return [...this.lineas.values()];
  }

  async bloquear(lineaId: string): Promise<LineaPorDescargar | null> {
    return this.descargadas.includes(lineaId) ? null : (this.lineas.get(lineaId) ?? null);
  }

  async marcarDescargada(lineaId: string): Promise<void> {
    this.descargadas.push(lineaId);
  }

  async pendientesDelMes(): Promise<number> {
    return this.lineas.size - this.descargadas.length;
  }
}

let e: EscenarioDeVentasEnMemoria;
let pendientes: PendientesEnMemoria;
let descargar: DescargarPendientes;

function pendiente(articuloId: string): string {
  const lineaId = randomUUID();
  pendientes.lineas.set(lineaId, {
    lineaId,
    ventaId: randomUUID(),
    numeroImpreso: 'CV-000001',
    fecha: '2026-11-18',
    fechaDeDescarga: '2026-11-18',
    descarga: 'existencia',
    cajaId: e.cajaId,
    caja: 'Caja',
    bodegaId: BODEGA,
    productoId: randomUUID(),
    descripcion: 'Refresco',
    articuloId,
    cantidad: '2.0000',
    total: '100.00',
    clienteId: null,
    nombreDelCliente: 'Cliente de mostrador',
    vendidaPor: e.operador.usuarioId,
    lotesVendidos: [],
  });
  return lineaId;
}

const pedir = (lineaId: string) => ({
  lineaId,
  lotes: [],
  autorizacionDeLoteVencidoId: null,
  motivoDeLoteVencido: null,
  motivoDeLoteVencidoTexto: null,
});

beforeEach(async () => {
  e = await new EscenarioDeVentasEnMemoria().preparar();
  pendientes = new PendientesEnMemoria();
  const caja = Caja.crear(e.empresa, { nombre: 'Tienda', localidadId: null, bodegaId: BODEGA, activa: true });
  await e.cajas.agregar(caja);
  e.cajaId = caja.id.valor;
  e.inventarios.bodegas.set(BODEGA, 'Tienda');
  descargar = new DescargarPendientes({
    guardia: guardiaDePrueba(e.unidad),
    unidadDeTrabajo: e.unidad,
    auditoria: e.auditoria,
    pendientes,
    cajas: e.cajas,
    controles: e.controles,
    autorizaciones: e.autorizaciones,
    ordenes: e.inventarios,
    inventarios: e.inventarios,
    modulos: { exigirActivos: async () => undefined },
    produccion: new ProduccionEnMemoria(),
  });
});

describe('DescargarPendientes', () => {
  it('saca cada línea con su fecha y la línea como origen; la que no alcanza dice hasta cuándo', async () => {
    const con = pendiente('con');
    const sin = pendiente('sin');
    e.inventarios.sinExistencia.add('sin');

    const resultados = await descargar.ejecutar(e.operador, [pedir(con), pedir(sin)]);

    expect(resultados).toMatchObject([
      { lineaId: con, descargada: true },
      { lineaId: sin, descargada: false, codigo: 'sin_existencia' },
    ]);
    expect(resultados[1]!.mensaje).toContain('18/11/2026');
    expect(e.inventarios.salidas).toMatchObject([{ origenId: con, fecha: '2026-11-18' }]);
    expect(pendientes.descargadas).toEqual([con]);
  });

  it('una línea ya descargada no sale dos veces', async () => {
    const linea = pendiente('con');

    await descargar.ejecutar(e.operador, [pedir(linea)]);
    const [segunda] = await descargar.ejecutar(e.operador, [pedir(linea)]);

    expect(segunda).toMatchObject({ descargada: false, codigo: 'linea_no_pendiente' });
    expect(e.inventarios.salidas).toHaveLength(1);
  });
});

describe('ResponderRevisionDelCierre', () => {
  const responder = () =>
    new ResponderRevisionDelCierre({ guardia: guardiaDePrueba(e.unidad), pendientes }).ejecutar(
      e.operador,
      '2026-11-01',
    );

  it('bloquea con pendientes y calla sin ellas', async () => {
    expect(await responder()).toBeNull();
    pendiente('con');

    expect(await responder()).toMatchObject({ hallazgos: [{ codigo: 'descargas_pendientes', nivel: 'bloquea' }] });
  });
});
