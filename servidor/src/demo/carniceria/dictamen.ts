/** El dictamen de ejemplo de la merma normal: un PDF que dice a la vista que no sirve ante la SAT, y su registro. */
import PDFDocument from 'pdfkit';
import { sumarDias } from '../../modulos/core/calendario/dominio/fecha-iso.js';
import { AVISO_DEL_DICTAMEN, EMISOR_DEL_DICTAMEN, MERMA_NORMAL, type CodigoDeArticulo, ARTICULOS } from './datos.js';
import type { Carniceria } from './quien.js';

const MERMAS = '/api/inventarios/mermas';

const renglones = (): string[] =>
  (Object.entries(MERMA_NORMAL) as [CodigoDeArticulo, string][]).map(
    ([codigo, porcentaje]) => `${ARTICULOS[codigo].nombre}: ${porcentaje} % de lo vendido`,
  );

export function pdfDelDictamen(): Promise<Buffer> {
  const documento = new PDFDocument({ size: 'LETTER', margin: 60 });
  const partes: Buffer[] = [];
  const listo = new Promise<Buffer>((resolver, rechazar) => {
    documento.on('data', (parte: Buffer) => partes.push(parte));
    documento.on('end', () => resolver(Buffer.concat(partes)));
    documento.on('error', rechazar);
  });
  documento.fontSize(20).text(AVISO_DEL_DICTAMEN.toUpperCase(), { align: 'center' });
  documento.moveDown().fontSize(12);
  documento.text('Documento inventado para enseñar Arrancar. No lo firmó ningún experto y no respalda nada.');
  documento.moveDown().text('Merma normal de vitrina de la carnicería (cifras de ejemplo):');
  for (const renglon of renglones()) documento.text(`- ${renglon}`);
  documento.end();
  return listo;
}

export async function registrarElDictamen(carniceria: Carniceria, fechaDeInicio: string): Promise<void> {
  const { actores, articulos } = carniceria;
  const { archivoId } = await actores.dueno.subir<{ archivoId: string }>(
    `${MERMAS}/dictamenes`,
    await pdfDelDictamen(),
    'dictamen-de-ejemplo.pdf',
  );
  await actores.dueno.post(MERMAS, {
    ...{ respaldo: 'dictamen', emisor: EMISOR_DEL_DICTAMEN, tipoDeEmisor: 'institucion', archivoId },
    ...{ fechaDelDictamen: sumarDias(fechaDeInicio, -10), valeDesde: fechaDeInicio },
    condiciones: `${AVISO_DEL_DICTAMEN}. Consiga el suyo con un experto independiente.`,
    articulos: (Object.entries(MERMA_NORMAL) as [CodigoDeArticulo, string][]).map(([codigo, porcentaje]) => ({
      articuloId: articulos[codigo],
      porcentaje,
    })),
  });
}
