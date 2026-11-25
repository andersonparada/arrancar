/**
 * CC-12: la disputa de la anulación vive en el Libro de compras. Caja chica la abre, la retira y la aclara por orden, y
 * «en disputa» se lee del libro.
 */

import { beforeAll, describe, expect, it } from 'vitest';
import { AyudasDeDocumentoAnulado } from './soporte/caja-chica-documento-anulado.js';
import { EscenarioDeComprobantes } from './soporte/caja-chica-comprobantes.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const entorno = usarEntornoApi();
let e: EscenarioDeComprobantes;
let a: AyudasDeDocumentoAnulado;

/** Las disputas que el libro guarda del documento del comprobante. */
const disputasDelLibro = (comprobanteId: string) =>
  comoPropietario<{ situacion: string; origen: string; documento_nuevo_id: string | null }>(
    `select d.situacion, d.origen, d.documento_nuevo_id from libro_de_compras.disputas_de_anulacion d
     join caja_chica.comprobantes c on c.documento_de_compra_id = d.documento_id where c.id = $1 order by d.creado_en`,
    [comprobanteId],
  );

beforeAll(async () => {
  e = await EscenarioDeComprobantes.preparar(entorno, 'cajachicadisputalibro');
  a = new AyudasDeDocumentoAnulado(e);
});

describe('la disputa de Caja chica en el libro', () => {
  it('abrirla y retirarla desde Caja chica queda en el libro con su origen', async () => {
    const { fondo, comprobanteId } = await a.conFelAnulada('Caja con disputa en el libro');

    await a.accion(comprobanteId, 'disputa', { motivo: 'Sí pagamos', prueba: 'Cheque 1234' });

    expect(await disputasDelLibro(comprobanteId)).toMatchObject([{ situacion: 'abierta', origen: 'caja-chica' }]);
    expect(await a.ficha(fondo.id)).toMatchObject({ documentosPorResolver: 1 });
    await a.accion(comprobanteId, 'retirar-disputa', { motivo: 'La SAT confirmó la anulación' });
    expect(await disputasDelLibro(comprobanteId)).toMatchObject([{ situacion: 'retirada' }]);
  });

  it('reemplazar estando en disputa la aclara en el libro con la FEL nueva', async () => {
    const { comprobanteId } = await a.conFelAnulada('Caja con disputa que se aclara');
    await a.accion(comprobanteId, 'disputa', { motivo: 'Sí pagamos', prueba: 'Cheque 99' });
    const { documentoId: nuevoId } = await e.registrarEnElLibro({ total: '300.00' });
    const nuevoEnLaBandeja = await e.enLaBandeja(nuevoId);

    const respuesta = await a.accion(comprobanteId, 'reemplazar', {
      reemplazoId: nuevoEnLaBandeja.id,
      motivo: 'El emisor dio otra FEL',
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.seguimiento).toMatchObject({ situacion: 'resuelto', disputa: null });
    const filas = await comoPropietario<{ situacion: string; documento_nuevo_id: string }>(
      `select d.situacion, d.documento_nuevo_id from libro_de_compras.disputas_de_anulacion d
       where d.documento_nuevo_id = $1`,
      [nuevoId],
    );
    expect(filas).toEqual([{ situacion: 'aclarada', documento_nuevo_id: nuevoId }]);
  });

  it('resolver con una salida retira la disputa abierta del libro', async () => {
    const { comprobanteId } = await a.conFelAnulada('Caja con disputa que se resuelve en el libro');
    await a.accion(comprobanteId, 'disputa', { motivo: 'Sí pagamos', prueba: 'Voucher 7' });

    const resuelta = await a.accion(comprobanteId, 'resolver', {
      salida: 'sin_recuperacion',
      motivo: 'Cerró el proveedor',
    });

    expect(resuelta.estado, JSON.stringify(resuelta.cuerpo)).toBe(200);
    expect(await disputasDelLibro(comprobanteId)).toMatchObject([{ situacion: 'retirada' }]);
  });
});
