import { describe, expect, it } from 'vitest';
import { operadorDePrueba, UnidadDeTrabajoEnMemoria } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { CompraLigadaEnGanaderia } from '../../../dominio/errores-de-salidas.js';
import type { ComprasLigadasAlLibro, MarcadorDeDocumentosAnulados } from '../../puertos/lineas-de-compras.js';
import type { RepositorioCompras } from '../../puertos/repositorio-de-salidas.js';
import { MarcarVentaConDocumentoAnulado, RechazarDocumentoLigadoAUnaCompra } from './escuchas-de-los-libros.js';

const operador = operadorDePrueba();

const ligadas = (compra: { compraId: string; numero: number; anioDeNumero: number } | null): ComprasLigadasAlLibro => ({
  delDocumento: async () => compra,
});

const repositorio = (visible: boolean): RepositorioCompras =>
  ({ buscar: async () => (visible ? ({} as never) : null) }) as unknown as RepositorioCompras;

const escucha = (compra: { compraId: string; numero: number; anioDeNumero: number } | null, visible = true) =>
  new RechazarDocumentoLigadoAUnaCompra({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    comprasLigadas: ligadas(compra),
    repositorio: repositorio(visible),
  });

const LIGADA = { compraId: '3f1c2a5e-8f0e-4c1a-9a61-0a6f5f2f7b11', numero: 7, anioDeNumero: 2026 };

describe('escucha del Libro de compras', () => {
  it('rechaza anular un documento ligado a una compra vigente y dice cuál si la ve', async () => {
    await expect(escucha(LIGADA).ejecutar(operador, { documentoId: 'd-1', causa: 'error_de_captura' })).rejects.toThrow(
      /7\/2026/,
    );
    await expect(escucha(LIGADA).ejecutar(operador, { documentoId: 'd-1' })).rejects.toBeInstanceOf(
      CompraLigadaEnGanaderia,
    );
  });

  it('no dice el número si el operador no ve la finca de la compra', async () => {
    const rechazo = escucha(LIGADA, false).ejecutar(operador, { documentoId: 'd-1' });

    await expect(rechazo).rejects.toThrow(/no tiene asignada/);
    await expect(rechazo).rejects.not.toThrow(/7\/2026/);
  });

  it('no veta cuando el emisor anuló la FEL ni cuando el documento no está ligado', async () => {
    const felAnulada = { documentoId: 'd-1', causa: 'fel_anulada_por_el_emisor' as const };

    await expect(escucha(LIGADA).ejecutar(operador, felAnulada)).resolves.toBeUndefined();
    await expect(escucha(null).ejecutar(operador, { documentoId: 'd-2' })).resolves.toBeUndefined();
  });
});

describe('escucha de los libros de ventas', () => {
  it('toma el candado compartido y después marca las ventas ligadas al documento anulado', async () => {
    const pasos: string[] = [];
    const marcador: MarcadorDeDocumentosAnulados = {
      marcar: async (modulo, documentoId) => {
        pasos.push(`${modulo}:${documentoId}`);
        return ['v-1'];
      },
    };
    const candado = {
      tomarExclusivo: async () => void pasos.push('exclusivo'),
      tomarCompartido: async () => void pasos.push('compartido'),
    };
    const unidadDeTrabajo = new UnidadDeTrabajoEnMemoria();
    const caso = new MarcarVentaConDocumentoAnulado({ unidadDeTrabajo, candado, marcador });

    await caso.ejecutar(operador, { modulo: 'libro-de-ventas', documentoId: 'd-9' });

    expect(pasos).toEqual(['compartido', 'libro-de-ventas:d-9']);
  });
});
