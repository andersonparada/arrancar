/** Órdenes enviadas, lo recibido, las facturas y sus ligas, para las pruebas de ORD-C4. */
import { consultar, HOY, RUTA_DOCUMENTOS } from './escenario-de-documentos.js';
import { bien } from './escenario-de-ligas.js';
import { lineaDeInventario, registrarDocumento, type EscenarioDeRecepciones } from './escenario-de-recepciones.js';

export const ORDENES = '/api/compras/ordenes';
export const FACTURAS = '/api/compras/facturas';
const POR_PAGAR = '/api/cuentas-por-pagar/documentos';

/** Los pasos comunes sobre el escenario que la prueba arma en su `beforeAll`. */
export function facturasDeOrdenes(escenario: () => EscenarioDeRecepciones) {
  const propietario = () => escenario().cuenta.propietario;
  const lineaDeBodega = (cambios: Record<string, unknown> = {}) => ({
    tipo: 'bien',
    destinoDelCosto: 'inventario',
    conceptoId: escenario().conceptoDeInventarioId,
    articuloId: escenario().articuloId,
    unidadId: escenario().referencias.unidadBaseId,
    descripcion: 'Concentrado',
    cantidad: '40',
    precioUnitario: '280',
    ...cambios,
  });

  const lineaDeServicio = () => ({
    tipo: 'servicio',
    destinoDelCosto: 'gasto',
    conceptoId: escenario().conceptoId,
    descripcion: 'Flete',
    cantidad: '1',
    precioUnitario: '500',
  });

  const leer = async (id: string) => (await propietario().get(`${ORDENES}/${id}`)).cuerpo as Record<string, any>;

  async function ordenEnviada(linea: Record<string, unknown>, cambios: Record<string, unknown> = {}) {
    const cuerpo = { proveedorId: escenario().proveedorId, fecha: HOY, lineas: [linea], ...cambios };
    const creada = await bien(propietario().post(ORDENES, cuerpo));
    return (await bien(propietario().post(`${ORDENES}/${creada.id}/enviar`, { revision: 1 }))) as Record<string, any>;
  }

  async function recibido(orden: Record<string, any>, cantidad: string) {
    const respuesta = await bien(
      propietario().post(`${ORDENES}/${orden.id}/recepciones`, {
        revision: (await leer(orden.id)).revision,
        fecha: HOY,
        bodegaId: escenario().bodegaId,
        claveDeIdempotencia: crypto.randomUUID(),
        lineas: [{ lineaDeOrdenId: orden.lineas[0].id, cantidad }],
      }),
    );
    return respuesta.recepcion as Record<string, any>;
  }

  const facturaDeBodega = (total: string) =>
    registrarDocumento(escenario(), { lineas: [lineaDeInventario(escenario(), total)] });

  const facturaDeServicio = () =>
    registrarDocumento(escenario(), { lineas: [{ conceptoId: escenario().conceptoId, total: '500.00' }] });

  const parte = (orden: Record<string, any>, lineaDeDocumentoId: string, cambios: Record<string, unknown>) => ({
    ordenId: orden.id,
    lineaDeOrdenId: orden.lineas[0].id,
    lineaDeDocumentoId,
    ...cambios,
  });

  const cuerpoDe = (partes: unknown[]) => ({
    claveDeIdempotencia: crypto.randomUUID(),
    motivoDeLaDiferencia: 'El precio subió',
    partes,
  });

  const ligar = (documentoId: string, cuerpo: unknown, quien = propietario()) =>
    quien.post(`${FACTURAS}/${documentoId}/ligas`, cuerpo);

  const desligar = (ligaId: string) => propietario().post(`${FACTURAS}/ligas/${ligaId}/anular`, { motivo: 'Era otra' });

  const deLaOrden = async (id: string, quien = propietario()) =>
    (await quien.get(`${ORDENES}/${id}/facturas`)).cuerpo as Record<string, any>;

  const anularDocumento = (id: string) =>
    propietario().post(`${RUTA_DOCUMENTOS}/${id}/anular`, { causa: 'error_de_captura', motivo: 'Mal' });

  const ligasVigentes = async (documentoId: string) =>
    (
      await consultar<{ n: number }>(
        'select count(*)::int as n from compras.facturas_de_ordenes where documento_de_compra_id = $1 and vigente',
        [documentoId],
      )
    )[0]!.n;

  async function autorizar(documentoId: string) {
    const [porPagar] = await consultar<{ id: string }>(
      'select id from cuentas_por_pagar.documentos where documento_id = $1',
      [documentoId],
    );
    await bien(propietario().post(`${POR_PAGAR}/registrar`, { documentos: [{ id: porPagar!.id }] }));
    await bien(propietario().post(`${POR_PAGAR}/autorizar`, { ids: [porPagar!.id] }));
  }

  return {
    propietario,
    lineaDeBodega,
    lineaDeServicio,
    leer,
    ordenEnviada,
    recibido,
    facturaDeBodega,
    facturaDeServicio,
    parte,
    cuerpoDe,
    ligar,
    desligar,
    deLaOrden,
    anularDocumento,
    ligasVigentes,
    autorizar,
  };
}
