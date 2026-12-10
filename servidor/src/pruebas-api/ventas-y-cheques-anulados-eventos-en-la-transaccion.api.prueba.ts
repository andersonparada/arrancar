/**
 * Libro de ventas y la bandeja de cheques anulados de Cuentas por pagar publican sus eventos dentro de la transacción
 * (CT-0a3): quedan en `core.registro_de_eventos` y, si la publicación falla, no se guarda nada.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../modulos/core/compartido/aplicacion/publicador-eventos.js';
import type { EventoDominio } from '../modulos/core/compartido/dominio/evento-dominio.js';
import { AnularDocumentoDeVenta } from '../modulos/libro-de-ventas/aplicacion/casos-uso/documentos/anular-documento-de-venta.js';
import { dependenciasDeDocumentos } from '../modulos/libro-de-ventas/composicion/documentos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { INICIO } from './soporte/cuentas-por-pagar-cheques-de-apertura.js';
import { chequeAnulado, deshacer, reconocer } from './soporte/cuentas-por-pagar-cheques-anulados.js';
import { EscenarioDePagos } from './soporte/cuentas-por-pagar-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  documentoDeVentaDePrueba,
  prepararEscenarioDeVentas,
  RUTA_DOCUMENTOS_DE_VENTA as RUTA,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';

const entorno = usarEntornoApi();
let ventas: EscenarioDeVentas;
let pagos: EscenarioDePagos;

class PublicadorQueFalla implements PublicadorEventos {
  async publicar(_eventos: readonly EventoDominio[]): Promise<void> {
    throw new Error('La publicación falló');
  }
}

const enElRegistro = async (empresaId: string, nombre: string) =>
  Number(
    (
      await comoPropietario<{ filas: string }>(
        'select count(*)::text as filas from core.registro_de_eventos where empresa_id = $1 and nombre = $2',
        [empresaId, nombre],
      )
    )[0]!.filas,
  );

beforeAll(async () => {
  ventas = await prepararEscenarioDeVentas(entorno, 'eventosventastx');
  pagos = await EscenarioDePagos.preparar(entorno, 'eventoscheques');
  const fijada = await pagos
    .propietario()
    .put(`/api/empresas/${pagos.mundo.escenario.cuenta.empresaId}/carga-inicial`, { fechaDeInicio: INICIO });
  expect(fijada.estado, JSON.stringify(fijada.cuerpo)).toBe(200);
});

describe('Libro de ventas', () => {
  it('registrar deja el evento en el registro; si la publicación falla la anulación no se guarda', async () => {
    const empresaId = ventas.cuenta.empresaId;
    const registrado = await ventas.cuenta.propietario.post(RUTA, documentoDeVentaDePrueba(ventas, { serie: 'TX' }));
    expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
    const id = registrado.cuerpo.documento.id as string;
    expect(await enElRegistro(empresaId, 'libro-de-ventas.documento_registrado')).toBe(1);

    const sesion = await ventas.cuenta.propietario.get('/api/sesion');
    const operador: Operador = {
      usuarioId: sesion.cuerpo.usuario.id,
      cuentaId: ventas.cuenta.cuentaId,
      empresaId,
      esSuperacceso: false,
    };
    const fallido = { ...dependenciasDeDocumentos(), publicadorEventos: new PublicadorQueFalla() };
    const peticion = { documentoId: id, causa: 'error_de_captura', motivo: 'Prueba' } as never;
    await expect(new AnularDocumentoDeVenta(fallido).ejecutar(operador, peticion)).rejects.toThrow(
      'La publicación falló',
    );
    const [fila] = await comoPropietario<{ estado: string }>(
      'select estado from libro_de_ventas.documentos where id = $1',
      [id],
    );
    expect(fila!.estado).not.toBe('anulado');
    expect(await enElRegistro(empresaId, 'libro-de-ventas.documento_anulado')).toBe(0);

    const anulado = await ventas.cuenta.propietario.post(`${RUTA}/${id}/anular`, {
      causa: 'error_de_captura',
      motivo: 'Prueba',
    });
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(await enElRegistro(empresaId, 'libro-de-ventas.documento_anulado')).toBe(1);
  });
});

describe('bandeja de cheques anulados', () => {
  it('reconocer y deshacer dejan sus eventos en el registro', async () => {
    const empresaId = pagos.mundo.escenario.cuenta.empresaId;
    const { movimientoId } = await chequeAnulado(pagos, '300.00');
    const proveedorId = (await pagos.mundo.unProveedor()).proveedorId;

    const creada = await reconocer(pagos, movimientoId, { proveedorId, naturaleza: 'proveedor' });
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    expect(await enElRegistro(empresaId, 'cuentas-por-pagar.cheque_de_apertura_anulado_decidido')).toBe(1);

    const deshecha = await deshacer(pagos, movimientoId);
    expect(deshecha.estado, JSON.stringify(deshecha.cuerpo)).toBe(204);
    expect(await enElRegistro(empresaId, 'cuentas-por-pagar.cheque_de_apertura_anulado_deshecho')).toBe(1);
  });
});
